---
# Sample content. Replace before publishing.
title: Building a home lab
titleEm: in UTM on a Mac
lead: How I set up Kali and a deliberately vulnerable target as virtual machines on my Mac, put them on their own network and ran the first scan.
date: 2026-12-06
category: write-up
tags: [Home lab, UTM, Kali Linux, Nmap]
where: My own lab
cover:
  command: $ nmap -sn 192.168.64.0/24
  result: 2 hosts up
  note: kali 192.168.64.3  ·  target 192.168.64.5
labNote: Both machines in this post are mine and stay on their own network. Only scan systems you own or have written permission to test.
draft: true
---

## Why a lab

Practice platforms are good for guided rooms. I also wanted somewhere I could break things freely. A lab on my laptop gives me that: I can snapshot a machine, wreck it and roll it back in a minute.

## The setup

I use UTM on a Mac. It runs two virtual machines on the same virtual network.

- Kali Linux as the attacker: 4 GB of RAM, 2 cores
- A deliberately vulnerable Linux box as the target: 2 GB of RAM, 1 core
- A snapshot of each machine before every session

## The first scan

With both machines running, I checked that Kali could see the target.

```bash
$ nmap -sn 192.168.64.0/24
Nmap scan report for 192.168.64.3
Host is up (0.00042s latency).
Nmap scan report for 192.168.64.5
Host is up (0.00061s latency).
Nmap done: 256 IP addresses (2 hosts up)
```

Two hosts answered, which is what I expected: Kali and the target.

![UTM window with two virtual machines running](./utm.png "UTM with both machines running.")

## What comes next

Next I'll scan the target's services and work through the first foothold. That gets its own post.
