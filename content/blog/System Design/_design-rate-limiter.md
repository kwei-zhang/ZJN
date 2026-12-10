---
title: Design Rate Limiter
date: '2026-12-10'
description: >-
  Study notes on designing a rate limiter: clarifying questions, requirements,
  and a high-level design with middleware, Redis, and rule selection.
tags:
  - System Design
  - Rate Limiter
---
System design notes on designing a rate limiter: the clarifying questions to ask, the functional and non-functional requirements, and a high-level design.

## Clarify the problem

- Why do we decide to create a rate limiter by ourself instead of use one from cloud service
- How do we want to design the rate limiter, by IP or by user
- What strategy do we want to use? [token bucket, fixed/sliding window]
- Are we designing a client rate limiter or server rate limiter
- What would be the scale of the rate limiting

## Functional / Non-Functional Requirement

### Functional Requirement (FR)

- Limit request, prevent server overload
- Prevent server from DOS attack

### Non-Functional Requirement (NFR)

- Low latency
- Availability
- High fault tolerance
- Scalability
- Low cost (memory usage)

## High Level Design

- We will create a middleware before API servers so it adapt with horizontal scaling
- The Rate Limiter will be stored in Redis to help distributed system architecture
- Rules store in separate file to allow dynamic change

### Architecture diagram

```mermaid
flowchart LR
    Client["Client"] --> RL{{"Rate limiter middleware"}}
    RL -- "success" --> API["API Servers"]
    RL --> Redis[("Redis")]
    RL --> Cache[("Cache<br/>(cached rules)")]
    Workers["Workers"] --> Cache
    Rules["Rules"] --> Workers

    RL -- "rate limited" --> Limited((" "))
    Limited -- "429: too many requests" --> Client
    Limited -. "option 1" .-> Drop["Request dropped"]
    Limited -. "option 2" .-> MQ["Message queue"]

    linkStyle 6 stroke:red
    linkStyle 7 stroke:red
```

*Figure 4-13 (recreated): rate limiter middleware architecture.*

How to read the diagram:

- The **Client** sends its request to the **Rate limiter middleware**.
- The middleware checks **Redis**, and reads the rules from the **Cache (cached rules)**. **Workers** load the rules from the separate **Rules** store into the cache.
- If the request passes (**success**), it is forwarded to the **API Servers**.
- If the request is **rate limited**, the client gets **429: too many requests**, and there are two options for the request: **option 1**, the request is dropped; **option 2**, it is put on a **Message queue**.

### Rate limiting rule selection

- **Token bucket**: each request cost a token, token will be refill per seconds
- **Fixed window**: number of request allowed in a period of time
- **Sliding window**: number of request allowed in a dynamic period of time

### For request exceed rate limit

1. Request drop, return 429 too many request
2. Add to a MQ and will be processed later

### Performance Optimization

- Use multiple data center to lower Redis check time
- Use monitor to make sure rate limiting does not delay the request
