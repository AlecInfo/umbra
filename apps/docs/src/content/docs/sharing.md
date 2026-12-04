---
title: "Sharing and permissions"
description: "Node permissions, teams, sharing and ownership transfer."
---

Every node has an owner: an account, or a team. The owner decides who else can see, use or manage it. Permissions are resolved by the API on every request; the network-level isolation between tenants is described in [How it works](/docs/architecture/#accounts-and-isolation).

## Node permissions

| Level | Grants |
|---|---|
| `read` | View the node, its metrics, its connected clients and its activity |
| `connect` | Route traffic through it (request a connect command) |
| `manage` | Change its settings; generate a new enrollment command |
| `admin` | Delete it |

Each level includes the ones above it. Two actions are reserved to **ownership**, whatever the level: sharing the node, and transferring it. An account granted `admin` runs the machine but cannot pass access on, so access only ever spreads from the owner, in ways the owner can see.

## Three layers

Permissions come from three layers and are **additive**: the effective permission on a node is the highest one any layer grants.

| Layer | Roles | Effect on nodes |
|---|---|---|
| Instance | `operator`, `user` | **None.** See below. |
| Team | `owner`, `admin`, `member` | On the team's nodes: owner and admin get `admin`, member gets `connect` |
| Node | `read` … `admin` | Explicit grant to an account, or to a whole team |

### The operator has no node permission

The operator administers the instance: accounts, registration, teams. This grants nothing on anyone's nodes, by construction: the operator's endpoints (`/api/v1/admin/*`) live outside the node permission resolver. A node is someone's internet connection, and running the server is not a reason to route through it.

## Sharing a node

On the node's page, **Share**:

- **with an account**: enter the email of an existing account on this server, and pick a level;
- **with a team**: pick one of your teams; every member gets the chosen level.

The grant applies immediately and can be changed or revoked from the same window.

## Teams

Create a team in **Settings → Team**. A team owns nodes jointly and has its own tenant.

Invite people by email. An invitation is a code (`umbra_invite_…`), valid seven days. With SMTP configured it is emailed; otherwise the dashboard shows it once, and you pass it on. The recipient pastes it in **Settings → Team → Join an organisation**.

Team owners and admins can share and transfer the team's nodes.

## Transferring a node

**Change owner** on the node's page moves it to another account or a team. The machine is moved to the new owner's tenant in Headscale. Transferring to an account removes your ownership; existing explicit grants stay.

## The simple interface

An account whose every node it has access to is granted at the `connect` level (typically a family member on a shared Pi) gets the simple interface by default. Read access, an empty account and the operator get the full one. The choice can be overridden per account in its settings.
