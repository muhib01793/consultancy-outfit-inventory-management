# User guide

This guide describes available workspace capabilities. Exact access and actions depend on the permissions and branch/warehouse assignments granted to the signed-in user. Ask an administrator to correct missing access; do not share accounts.

## Sign-in and access

Sign in with the account provisioned by an administrator. Inactive accounts and revoked sessions cannot access protected operations. Contact an administrator if the account is locked or access is unexpectedly lost.

Users and roles are administered by a Super Admin. Users may have branch and warehouse assignments in addition to role permissions. The interface is not a substitute for server-side authorization.

## Catalog and locations

Use the Products and Categories pages for catalog records, and Branches and Warehouses for operational locations. Where supported, deactivate records instead of trying to remove history. Products/categories are company-wide; operational inventory, purchases, transfers, and reports are limited by assigned locations.

## Inventory

Use the inventory and movement screens to review on-hand balances and movement history. Opening stock, receiving, issuing, adjustments, returns, and damage are recorded as stock movements. Provide an accurate reason/reference where requested; do not edit the database or use a balance change to conceal a discrepancy.

## Purchases and transfers

Creating a purchase order does not receive stock. Use the receiving action only for quantities physically received. A transfer request/approval does not place stock in the destination; dispatch and destination receipt are distinct steps. Report shortages or discrepancies through the receiving workflow.

## Reports, audit, and notifications

Inventory, purchase, and damage reports apply the user's authorized branch/warehouse scope. CSV export includes only the rows matching the same scope and filters. Purchase report values are derived from entered line costs and quantities and do not include a defined currency or paid status. Damage status is not tracked.

Notifications belong to the current user. Audit log access is restricted to Super Admins with the audit permission.

## Settings and support

The Settings page currently displays account/access information; there are no defined editable system settings. Report unexpected balances or access issues with a record reference and approximate time. Do not include passwords, session tokens, or unnecessary personal/supplier information in support messages.

This guide does not certify any workflow as database-tested. See [testing status](./testing.md).
