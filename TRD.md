## 1. Overview

This document describes the design and implementation of a Time-Off Microservice responsible for managing employee time-off requests while maintaining balance consistency with an external Human Capital Management (HCM) system.

The service acts as the primary interface for employees and managers within ExampleHR, while the HCM system remains the authoritative source of truth for balance data.

The implementation focuses on:

- Maintaining balance integrity
    
- Preventing inconsistent updates
    
- Handling realtime and batch synchronization
    
- Supporting defensive validation against stale or duplicate updates
    
- Providing deterministic and testable behavior
    

The system was implemented using:

- NestJS
    
- Prisma ORM
    
- SQLite
    
- REST APIs
    
- End-to-end integration tests using Jest and Supertest
    

---

# 2. Problem Statement

ExampleHR allows employees to submit and manage time-off requests. However, employee balances may also change externally through the HCM system due to events such as:

- Annual balance refreshes
    
- Work anniversary grants
    
- Administrative adjustments
    
- Changes made outside ExampleHR
    

This creates several consistency challenges:

- Multiple systems may update balances concurrently
    
- Duplicate sync events may occur
    
- Sync events may arrive out of order
    
- Employees may attempt requests using stale balance information
    
- External validation may fail during approval
    

The service must therefore maintain internal consistency while remaining synchronized with the HCM source of truth.

---

# 3. Goals

## Functional Goals

- Create time-off requests
    
- Approve or reject requests
    
- Reserve balances during pending approval
    
- Deduct balances on approval
    
- Release reserved balances on rejection
    
- Synchronize balances from external HCM systems
    
- Support realtime and batch synchronization endpoints
    
- Prevent duplicate sync processing
    
- Reject stale synchronization events
    

## Non-Functional Goals

- Maintain deterministic balance behavior
    
- Prevent race-condition related inconsistencies
    
- Provide transactional integrity
    
- Support idempotent operations
    
- Maintain clear separation of responsibilities
    
- Provide strong automated test coverage
    

---

# 4. Non-Goals

The following features were intentionally excluded from scope:

- Authentication and authorization
    
- Multi-level approval workflows
    
- Holiday calendars
    
- Partial-day requests
    
- Timezone normalization
    
- Notification systems
    
- Distributed queues or event buses
    
- Horizontal scaling strategies
    
- Advanced audit reporting
    

These concerns are outside the requirements of the take-home assignment.

---

# 5. High-Level Architecture

The system is divided into the following modules:

|Module|Responsibility|
|---|---|
|Requests Module|Handles creation and lifecycle of time-off requests|
|Balances Module|Manages balance calculations and mutations|
|Sync Module|Handles realtime and batch synchronization|
|HCM Module|Simulates integration with external HCM validation|
|Prisma Module|Database access layer|

The service follows a layered architecture:

```text
Controller -> Service -> Prisma/Database
```

Business logic is concentrated within service layers while controllers remain thin.

---

# 6. Data Model

## Balance

Represents employee leave balances scoped per employee and location.

### Fields

|Field|Purpose|
|---|---|
|employeeId|Employee identifier|
|locationId|Location identifier|
|availableDays|Total available leave|
|reservedDays|Leave reserved by pending requests|
|version|Optimistic concurrency control|
|lastSyncedAt|Timestamp of latest HCM sync|

### Constraints

```text
(employeeId, locationId) UNIQUE
```

This guarantees a single balance record per employee-location combination.

---

## TimeOffRequest

Represents a leave request lifecycle.

### Statuses

|Status|Meaning|
|---|---|
|PENDING|Awaiting approval|
|APPROVED|Approved and deducted|
|REJECTED|Rejected and released|
|FAILED|Reserved for external validation failures|
|CANCELLED|Reserved for future cancellation support|

### Idempotency

Optional idempotency keys prevent accidental duplicate request creation.

---

## SyncEvent

Tracks synchronization events received from HCM.

### Purpose

- Prevent duplicate event processing
    
- Provide traceability
    
- Support stale-event detection
    

### Constraints

```text
externalId UNIQUE
```

---

# 7. Request Lifecycle

## Request Creation

When a request is created:

1. The employee balance is loaded
    
2. Effective balance is calculated:
    

```text
effectiveBalance = availableDays - reservedDays
```

3. Balance sufficiency is validated
    
4. Requested days are reserved
    
5. Request is stored with `PENDING` status
    

Reservation prevents over-allocation while approvals are pending.

---

## Request Approval

When a manager approves a request:

1. Request status is validated
    
2. Reserved balance is released
    
3. HCM validation is performed
    
4. Available balance is deducted
    
5. Request status becomes `APPROVED`
    

The HCM validation step acts as a defensive consistency check against stale internal state.

---

## Request Rejection

When a request is rejected:

1. Reserved balance is released
    
2. Request status becomes `REJECTED`
    

No deduction occurs.

---

# 8. Balance Synchronization Strategy

The service supports two synchronization modes.

## Realtime Synchronization (Implicit)

Processes individual balance updates from HCM. This is done through the Batch Synchronization endpoint which processes an array of events (which can also be a single realtime event).

Example:

```json
{
  "externalId": "event-1",
  "employeeId": "emp-1",
  "locationId": "loc-1",
  "availableDays": 15,
  "eventTimestamp": "2026-06-11T00:00:00Z"
}
```

## Batch Synchronization

Processes arrays of realtime events.

Batch processing reuses the same synchronization logic to ensure consistent behavior between realtime and batch flows.

---

# 9. Duplicate Event Handling

Duplicate synchronization events are prevented using:

```text
externalId UNIQUE
```

If insertion fails due to a duplicate external identifier:

- The event is ignored
    
- No balance mutation occurs
    
- Processing remains idempotent
    

This protects against retries and duplicate delivery from external systems.

---

# 10. Stale Event Protection

Sync events may arrive out of order.

To prevent older data from overwriting newer balances:

```text
eventTimestamp < lastSyncedAt
```

Events older than the current balance state are ignored.

This ensures eventual consistency while preventing rollback of balance data.

---

# 11. Concurrency Handling

The service uses optimistic concurrency control through the `version` field on balances.

Balance mutations use conditional updates:

```text
WHERE id = ? AND version = ?
```

If no rows are updated:

- A concurrency conflict occurred
    
- The operation fails safely
    
- Inconsistent balance mutations are prevented
    

This approach was selected over pessimistic locking due to SQLite constraints and the simplicity requirements of the assignment.

---

# 12. Transaction Strategy

Critical operations execute inside database transactions.

Transactional operations include:

- Request creation
    
- Reservation updates
    
- Approval flows
    
- Balance deductions
    
- Reservation releases
    

This guarantees atomicity across related balance operations.

---

# 13. API Design

## Requests

### Create Request

```http
POST /time-off-requests/create
```

### Update Request Status

```http
POST /time-off-requests/:id/status
```

---

## Balances

### Get Employee Balances

```http
GET /balances/:employeeId
```

---

## Synchronization

### Batch Sync

```http
POST /sync/batch
```

---

# 14. Error Handling Strategy

The service explicitly validates:

- Invalid request statuses
    
- Missing balances
    
- Insufficient balances
    
- Non-pending requests
    
- Duplicate sync events
    
- Stale synchronization events
    
- Concurrent modification conflicts
    

The goal is to fail safely and preserve consistency rather than attempting partial recovery.

---

# 15. Testing Strategy

The project uses end-to-end integration testing with:

- Jest
    
- Supertest
    
- SQLite test database
    

## Covered Scenarios

### Requests

- Request creation with sufficient balance
    
- Rejection on insufficient balance
    
- Approval deducting balance correctly
    
- Rejection releasing reservations
    
- Invalid request states
    

### Synchronization

- Duplicate event handling
    
- Stale event rejection
    
- Out-of-order event handling
    
- Balance updates after valid sync
    

The tests focus on business invariants and regression prevention rather than implementation details.

---

# 16. Alternatives Considered

## Pessimistic Locking

Rejected because:

- SQLite has limited locking granularity
    
- Increased complexity was unnecessary
    
- Optimistic concurrency sufficiently addressed assignment requirements
    

---

## Event Sourcing

Rejected because:

- Adds significant implementation complexity
    
- Requires replay infrastructure
    
- Exceeds scope of the assignment
    

However, SyncEvent persistence partially preserves auditability.

---

## Asynchronous Queue-Based Processing

Rejected because:

- Assignment scope did not require distributed processing
    
- Synchronous processing simplified transactional guarantees
    
- Reduced infrastructure complexity
    

---

# 17. Future Improvements

Potential future enhancements include:

- Retry queues for failed HCM validations
    
- Full audit history
    
- Webhook/event-driven architecture
    
- Distributed message processing
    
- Authentication and RBAC
    
- Request cancellation flows
    
- Metrics and observability
    
- Pagination and filtering
    
- OpenAPI documentation
    

---

# 18. Conclusion

The Time-Off Microservice provides a consistent and defensive approach to leave management in an environment where external systems may independently modify balance data.

The implementation prioritizes:

- Balance integrity
    
- Deterministic synchronization behavior
    
- Transactional safety
    
- Idempotent processing
    
- Concurrency protection
    
- Comprehensive automated testing
    

The resulting system satisfies the requirements of the assignment while remaining intentionally scoped and maintainable.