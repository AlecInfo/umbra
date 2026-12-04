---
title: "Administration"
description: "The operator role, registration modes and account management."
---

The first account created on a server becomes its **operator**. Operators administer the instance from **Settings → Instance**, backed by the `/api/v1/admin/*` endpoints. They have no permission on nodes they do not own ([why](/docs/sharing/#the-operator-has-no-node-permission)).

## Registration modes

| Mode | Who can create an account |
|---|---|
| `open` | Anyone who reaches the dashboard. The default. |
| `invite_only` | People with a pending, unexpired invitation for their email |
| `closed` | Nobody; the operator creates accounts |

The first account can always be created, whatever the mode, so a fresh install cannot lock out the person deploying it. Accounts created through [single sign-on](/docs/sso/) follow the same mode.

## Managing accounts

The operator sees every account with its node count, and can:

| Action | Effect |
|---|---|
| Create an account | With a temporary password. The holder must change it before doing anything else. |
| Reset a password | Same mechanism, for someone locked out |
| Edit an account | Change its name or email. |
| Disable an account | It can no longer sign in, and its open sessions are revoked. Its nodes and machines stay on the network. Operators cannot disable their own account. |
| Delete an account | Its tenant is deleted from Headscale: its nodes and clients leave the network. |
| Promote or demote | Make another account an operator, or revoke it. The last operator cannot be demoted. |

Without SMTP, temporary passwords are shown once in the dashboard. With SMTP, they are emailed.

## Managing teams

The operator can list every team, change members and roles, and delete a team. Deleting a team deletes its tenant: its nodes and the clients connected to them leave the network.

## Audit trail

Sign-ins and sign-outs are recorded with their IP address and user agent. Each person sees their own in **Settings → Security → Login logs**, along with their active sessions, which they can revoke one by one.

## See also

- [Single sign-on](/docs/sso/)
- [Data and privacy](/docs/data/)
