---
title: "Dissecting PHP2Shell: a pre-auth RCE, and a free lesson in runtime memory management"
lead: "I spent a lunch break labbing two PHP runtime CVEs, watched a public PoC hand me a shell on an app with no real code, and learned more about memory management than any tutorial taught me."
date: 2026-12-07
category: write-up
tags: [Memory corruption, PHP, Docker, Kali, UTM]
where: Home lab
cover:
  command: "$ python3 php2shell_auto.py -u 127.0.0.1:8106"
  result: "RCE CONFIRMED"
  note: "uid=33(www-data)"
draft: false
---

So, I spent my lunch break labbing away at two fascinating CVEs (CVE-2026-109618 and CVE-2026-109619), as one does.

I spun up a vulnerable PHP server in Docker, pointed a public proof-of-concept at it, and watched it hand me a shell on a web app that contained (and I want to stress this!) no actual code. Okay, fine, it printed its version number. But no application code other than that, and it fell anyway.

This lab taught me something far more important than executing payloads – I learned memory management, and it was more understandable than any tutorial can make it. Let's get into it.

## My setup

A quick word on the lab before we dig in, because you'll want your own to play along.

Everything here runs inside a Kali VM on UTM. I'm on Apple Silicon, so the whole thing is ARM64 – tuck that away, because it comes back to bite us once we start staring at addresses later. Inside the VM there's nothing exotic: Docker, and the public PoC repo cloned down.

The repo does the heavy lifting. It ships the lab harness and the exploit, and it pulls stock `php:<version>-apache` images, so every target is just an unmodified PHP build sitting behind Apache on Debian. The "application" running on top is a single line of PHP – `<?php echo PHP_VERSION;` – and nothing more.

That's the whole rig. Kali in UTM, Docker, clone the repo, done. Spinning the targets up is the lab section, coming shortly.

## So what IS PHP2Shell?

PHP2Shell is a pair of vulnerabilities in the PHP runtime itself (which is the engine PHP runs on, written in good old C). They're officially called CVE-2026-109618 and CVE-2026-109619, and they chain together into something that matters – unauthenticated remote code execution. Definitely something you don't want on your server.

These vulnerabilities are both rated 9.2 on CVSS v4.0, and that speaks enough about how serious remediation is. Thankfully, PHP shipped emergency fixes on Oct 21, 2026.

![php2shell_auto.py auto-detecting the lab target](./banner.png "php2shell_auto.py detecting the target: PHP 8.5.11 behind Apache 2.4.69.")

## So why should this affect you..?

Well, the keyword here is – this is a core vulnerability in PHP's runtime / engine. Not a vulnerability a developer carelessly left, and not one that a developer can simply fix by cleaning up their code. Considering what portion of the internet PHP powers, anything from your WooCommerce/Magento store to a government website could be affected.

In fact, here's my lab's entire application, to prove I am not kidding.

```php
<?php echo PHP_VERSION;
```

Like I said, a simple web app stating its own PHP version.

No sessions, user input and databases – but it still popped on the first clean run. PHP2Shell runs way before PHP ever opens your .php file; it runs during startup. By the time your code would get a say, the attacker has already won.

And this has been sitting here a while – the underlying flaw reportedly reaches all the way back to PHP 5.4, released in 2012, which means it sat in the engine for over a decade. And it's not theoretical: it's been seen exploited in the wild. If you run internet-facing PHP, you've been exposed since then.

## A crash course in runtime memory (the part that made it click)

But first, let me walk you through how PHP (and most programs) handle runtime memory.

You need to understand a few concepts first, and I'll try to build on them sequentially.

**1. Heap and pointers:**

Imagine this. A running program gets a big range (keyword: range) of CPU memory to work in. It's usually the OS/kernel that hands it out. The heap is one part of that range, usually a dedicated region for data whose size it will figure out at runtime (that can be a string from a request, a session structure, etc.).

So when a program needs space, it asks a memory manager for a block (just like the heap) and gets back the block's address: usually a hexadecimal number, like `0x55f3..c010`. That address is a variable, called a pointer (kind of because it just points to where that block of memory lives. self-explanatory, isn't it?).

In C that looks like this:

```c
char *p = malloc(100);   // "give me 100 bytes"; p now holds the block's address
```

PHP has its own memory manager for this, the Zend Memory Manager (he's the big boss who handles memory allocation!). You'll see the big boss yell out `zend_mm_heap corrupted` when its bookkeeping stops adding up in a bit (don't worry Zend, it happens to all of us).

**2. Freeing, and reuse:**

Let's say the program is done using that block for whatever purpose it had. It frees it, hands it back to the manager (Zend, Mr. Big Boss), which parks it on a list of free blocks and will give that same block we just used to the next thing that asks for a block of the same size.. hence, it's predictable. It's good to know that while the block is freed up, the pointer is still sitting there even if you're no longer using that block. You see where we are going?

**3. Use-after-free:**

Here's a critical moment: You've just freed a block back to the CPU, but your old pointer is still, well, pointing back to the address of that block – this is what's called a dangling pointer.

In C:

```c
char *p = malloc(100);
free(p);                 // the block goes back to the manager...
                         // ...but p still holds the old address - that's the dangling pointer
char *q = malloc(100);   // next same-size request hands back the SAME block, so q == p
```

Now.. what if somebody was to reuse that block? And I'm not talking about your innocent program – I'm talking about an attacker controlling that block of bytes.

**4. So what would the attacker put in that block?:**

At least that was my first thought. Say it really is 100 bytes – that's not nearly enough to plant complex malware.

..Except you don't need to. Instead, an attacker can just place what's called a function pointer – another address the program will call, which most likely won't be confined to just 100 bytes. In PHP, a good target for that would be HashTable, which is PHP arrays in their C structure, because it carries a function pointer called pDestructor. But why is pDestructor important? Well, it's the function PHP runs when it tears an array down – it gets called on each element to clean it up, and PHP is building and destroying arrays constantly (every request that finishes, every function that returns, every temporary value that falls out of scope sets one off). pDestructor executes often enough to make whatever you place in its place (get why it's a function pointer now) surely execute.

**5. ASLR:**

Hold your horses. We still have one more issue. That function pointer to pDestructor would not be useful to us unless we write a real block address of the CPU to it (especially an address that points to PHP's "run a shell command" function, called zif_system). Back in the day this was predictable – you could hardcode the address (0xdeadbeef is the classic hex-speak placeholder people write for it) and guess right. However, modern systems now use ASLR – Address Space Layout Randomization – and as the name suggests, it's harder than before to guess where zif_system lives.

..But nothing is stopping us today, so you guessed it right – we'll bypass it. We only need to leak one real address and subtract its known offset. Quick definitions before that sentence does your head in: the base is just the address where the engine got loaded this run (its starting point), and an offset is the fixed distance from that base to a specific thing inside it. The trick ASLR misses is that it shuffles the base every run, but those offsets never move – zif_system is always the same distance into the engine. So one leaked address, minus its known offset, hands you the base. Boom. Now you can compute the address of everything. One leaked address from a pointer and randomization is no longer in our way. Good job.

There, that was a mouthful. We have our toolkit. Heap, pointers, free-and-reuse, use-after-free, function pointers, and a leak to beat ASLR. Now it's time to chain.

## The two bugs

CVE-2026-109618 is the first half. While PHP (or more specifically, Big Boss Zend) is partway through setting up a request, such as allocating session structures or storing pointers to them, it can be pushed to run out of memory at an unluckily bad moment. That failure will make it cease allocating or setting up and force it to start cleaning up connections instead. Except, when PHP was written, it assumed it was cleaning up a finished setup state. In the case of running out of memory while setting up, that obviously can't be true. While cleaning up, it frees a block that another process in PHP is holding onto – what did we call this? Exactly. A dangling pointer, created inside PHP's own session machinery. PHP describes it as RCE via out-of-memory corruption during request cleanup. But that's just fancy wording for something my mom always told me – "never leave your work half finished, Daniela" – I guess she was right. Let's finish this chaining.

The second CVE, CVE-2026-109619, is what we will be chaining with. Remember, we now have a dangling pointer pointing to a freed block. And what did we say about those freed blocks? Reusing them is usually very predictable, and just-used blocks are usually handed back first. PHP calls this stale request-owned global state reused by a later request.

Put plainly, these are two vulnerabilities that are like bread and butter, for better or worse – depends on which side you're on. 109618 is what leaves the pointer dangling through the panic cleanup after memory is full, and 109619 is what happens when somebody else reclaims those blocks to fill them with whatever they want.

So, this chain can be broken into three stages (this is how the public PoC I used runs it anyway):

1. **Stage 1 – heap leak.** Leak a real heap address so we can understand where our own reused block is sitting.
2. **Stage 2 – libphp leak.** libphp.so is the PHP engine, but loaded into Apache (a web server) worker as a shared library. If we can map out where libphp.so is, we can subtract the offset to recover where the engine loaded this run and use this to de-randomize ASLR.
3. **Stage 3 – control flow.** With the base located, we can compute the real address of zif_system (this is PHP's internal C function for running shell commands if you remember), forge a fake HashTable (PHP's internal array structure in C) and point a pDestructor at it. The rest is history – PHP's own cleanup will inevitably call it, believing it's still pDestructor, but you just pointed it to your zif_system.

Here's that chain landing on my 8.5.11 target:

![The winning run: three stages, then PRE-AUTH RCE CONFIRMED](./rce-confirmed.png "The chain landing on 8.5.11: three stages, then PRE-AUTH RCE CONFIRMED as www-data.")

```console
[*] memory_limit=8M · huge_mb=12
[*] reading libphp symbols from container p2s-lab-8511
[*] zif_system   0x5314f0
[*] stage 1: heap leak (attempt 1/3)
[*] chunk base  = 0xffffb8800000
[*] stage 2: libphp leak (attempt 1/3)
[*] libphp base = 0xffffb5200000
[*] stage 3: HTDATA=0xffffb88690d8  ZIF=0xffffb57314f0
[*] W3 attempt 1
PROOF: uid=33(www-data) gid=33(www-data) groups=33(www-data)

RESULT: PRE-AUTH RCE CONFIRMED
```

And this is where all that memory theory pays off, in one line of arithmetic. The tool read `zif_system` at a fixed offset of `0x5314f0` inside the engine. It leaked the engine's base this run as `0xffffb5200000`. Add them:

```
0xffffb5200000  +  0x5314f0  =  0xffffb57314f0
```

That's exactly the `ZIF=0xffffb57314f0` on the stage 3 line. ASLR hid where `system` lived; one leak and one addition found it.

## The lab

I actually tested a row of servers with different versions, not just one. A small script brings up a different PHP build on each port, so I could watch the exploit's version-aware profiles do their thing.

![The lab harness starting one PHP build per port](./lab-matrix.png "The lab harness bringing up each PHP build on its own port.")

```console
┌──(daniela㉿kali)-[~/php2shell]
└─$ python3 tools/php2shell_labs.py up
[*] 7.4.33: starting php:7.4-apache on :8100
    ready → http://127.0.0.1:8100/
[*] 8.0.30: starting php:8.0-apache on :8101
    ready → http://127.0.0.1:8101/
...
[*] 8.5.11: starting php:8.5.11-apache on :8106
    ready → http://127.0.0.1:8106/
```

```console
┌──(daniela㉿kali)-[~/php2shell]
└─$ python3 tools/php2shell_auto.py \
    -u http://127.0.0.1:8106/index.php \
    --container p2s-lab-8511 \
    --repo-dir vendor/php2shell-upstream

[*] CHAIN 01/01   automatic target detection / fixed command proof
00:00.00  DISCOVER  http://127.0.0.1:8106/index.php
00:00.03  OK        PHP 8.5.11 · Apache/2.4.69 (Debian)
00:00.03  CRIT      multiple builds for PHP 8.5.11: ...-aarch64, ...-amd64
00:00.03  INFO      pass --arch aarch64|amd64 or --profile NAME
```

Keep in mind the exact addresses of the blocks will differ based on the CPU architecture. As you can tell, my lab is running on ARM64, or simply an Apple Silicon. On amd64 they will look different and the exploit needs to know which build it's hitting – that's the CRIT multiple builds line asking me to pick. If you reproduce this, don't expect my numbers, expect different ones on your machine based on your CPU's architecture.

## So.. how does the blue team hunt this?

Okay, blue team, I haven't forgotten about you. And if it felt that way, I'm sorry, but I'm about to make it up to you.

Here's the Apache log from the container while the exploit ran:

![The Apache error log during the exploit run](./apache-log.png "The Apache error log: zend_mm_heap corrupted, Abort and Segmentation fault, every request still a 200.")

```console
└─$ docker logs p2s-lab-8511
... Apache/2.4.69 (Debian) PHP/8.5.11 configured -- resuming normal operations
172.17.0.1 - - "GET  /index.php HTTP/1.1" 200 195    "-" "php2shell-auto/2.0"
172.17.0.1 - - "POST /index.php HTTP/1.1" 200 367    "-" "php2shell-auto/2.0"
172.17.0.1 - - "POST /index.php HTTP/1.1" 200 693    "-" "-"
zend_mm_heap corrupted
AH00161: server reached MaxRequestWorkers setting
AH00052: child pid 17 exit signal Abort (6)
172.17.0.1 - - "POST /index.php HTTP/1.1" 200 12665   "-" "-"
AH00052: child pid 20 exit signal Segmentation fault (11)
```

If I was on the blue side and I was filtering for error codes, I would have missed this. To my surprise, every request is a 200. The dying worker had already sent its response by the time it fell over.

Reading the rest of it:

- `zend_mm_heap corrupted` is PHP noticing its own memory is in a broken state and refusing to continue.
- `Abort (6)` right after it is PHP pulling its own plug. It's the engine aborting because it caught the corruption.
- `Segmentation fault (11)` is an attempt that dereferenced a bad address and missed.
- `AH00161: server reached MaxRequestWorkers` is the collateral damage. Workers die every couple of seconds, Apache can't respawn them fast enough, and the pool runs dry. So even a failed run is loud and drags the server down with it.

## Detection

This is based off of what showed in my logs, in order of trustworthiness of the signal:

- Apache children dying every couple of seconds, alternating `Abort (6)` and `Segmentation fault (11)`, each abort preceded by `zend_mm_heap corrupted`. This is by far the strongest thing to hunt for because it's a pattern you can't dismiss.
- `AH00161: server reached MaxRequestWorkers` – the worker pool getting drained by the crash storm.
- Repeated POSTs to a single endpoint returning identical response sizes (`693` bytes for me), with the occasional much larger one (~12 KB) where memory leaked back to the client.
- All of it under HTTP `200`. If you filter for error codes, you'll scroll right past the attack.
- If you're lucky, a tell-tale User-Agent (`php2shell-auto/2.0`). Trivial to spoof, so treat it as a bonus, not a rule.

## So.. how to fix?

Well, this better be your daily reminder to always update. Patches for this were released on Oct 21, 2026 as PHP 8.5.12, 8.4.27, 8.3.36 and 8.2.35. Better yet, go to the latest release. On November 19, PHP shipped another round (8.5.13, 8.4.28, 8.3.37, 8.2.36, plus the new 8.6.0) that cleaned up further session-handling bugs and, importantly, turned session.upload_progress off by default. (session.upload_progress is the PHP feature that records how far along a file upload is by writing it into the user's session mid-upload – it's the attacker's doorway into session memory here, which is exactly why switching it off helps.)

So the current-as-of-writing targets are 8.2.36 / 8.3.37 / 8.4.28 / 8.5.13 or later.

Keep in mind PHP 8.2 reaches end of life on Dec 31, 2026.

Not a fix, but better than nothing, is to set session.upload_progress.enabled=0 and restart your PHP workers, then update to latest as soon as you get the chance to.

## Before you clone a single PoC – read this

I'm dropping the lighthearted tone for this part, because it matters.

The second PHP2Shell went public, the race to ship a working PoC brought the predators out with it. At least one "PHP2Shell PoC" doing the rounds was trojanized – a real research project with a single malicious binary slipped in, a Rust-based remote access trojan, aimed squarely at the people most likely to clone it. Us. It was pushed through Telegram and dressed up to look like the genuine article.

So treat every PoC as hostile until you've read it:

- Don't run anything you haven't actually read through first.
- Judge a repo by its commit history and its author, not its star count – stars get bought and botted.
- Be especially suspicious of any PoC that ships a pre-built executable instead of source you can audit.
- Do all of it in a throwaway VM that can't reach anything you care about. Which, conveniently, is the exact lab this whole post is built on.

I'm not linking the malicious copies. The repo I used is linked below – verify it yourself before you take my word for it, too.

## Takeaways

Wow, what a journey! I came to have fun and mess around with what I thought was the "hot" CVE(s) of the year and left with so. much. knowledge.

And as a self-proclaimed nerd, I love that.

What makes PHP2Shell so fascinating is how ordinary it is. Everyday operations PHP does get executed in such a way that PHP does this to itself and the attacker is only there to plant their code. It's a beautiful chain of danger.

Also just as fascinating is how human minds were able to come up with and contribute to this and then even remediate it. You can also find the PoC I used here: github.com/devploit/php2shell, all thanks to human researchers.

I'm not undermining the role of AI in this discovery. That is another conversation of its own and we are yet to see the security landscape in the next few years with the rise of AI.

If you've been brushing off learning your low-level, now's the time. I did this lab in my lunch break, and am doing the write-up now, at 1 in the morning (and tomorrow is monday, so I should probably sleep!). But my love for cybersecurity knows no time, and I know yours doesn't either! So grab your virtual machine, spin up a docker container with Apache running an unpatched PHP version and get to work!
