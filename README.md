# Time-Off Microservice

A NestJS-based microservice for managing employee time-off requests while maintaining synchronization with an external Human Capital Management (HCM) system.

The service supports:

- Time-off request creation
    
- Approval and rejection workflows
    
- Defensive balance validation
    
- Balance reservation handling
    
- Batch synchronization from HCM systems
    
- Duplicate event protection
    
- Stale event rejection
    
- Optimistic concurrency control
    
- End-to-end integration testing
    

---

# Tech Stack

- NestJS
    
- Prisma ORM
    
- SQLite
    
- Jest
    
- Supertest
    

---

# Project Structure

```text
src/
├── balances/
├── hcm/
├── prisma/
├── requests/
├── sync/
└── main.ts
```

---

# Getting Started

## Install Dependencies

```bash
npm install
```

## Configure Environment

Create a `.env` file:

```env
DATABASE_URL="file:./dev.db"
```

## Run Prisma Migrations

```bash
npx prisma migrate dev
```

## Start the Application

```bash
npm run start:dev
```

The API will run on:

```text
http://localhost:3000
```

---

# Running Tests

## Execute End-to-End Tests

```bash
npx jest --config ./test/jest-e2e.json --runInBand
```

The test suite validates:

- Request creation
    
- Insufficient balance handling
    
- Approval and rejection flows
    
- Reservation management
    
- Duplicate sync protection
    
- Stale sync rejection
    
- Out-of-order sync handling
    

---

# Core Concepts

## Balance Reservation

Pending requests reserve balance before approval.

Effective balance is calculated as:

```text
availableDays - reservedDays
```

This prevents over-allocation while requests are awaiting approval.

---

## HCM Synchronization

The HCM system remains the source of truth for balances.

The service processes batch synchronization events and protects against:

- Duplicate events
    
- Out-of-order events
    
- Stale balance overwrites
    

Each sync event is persisted using a unique `externalId`.

---

## Optimistic Concurrency Control

Balances use a `version` field to prevent conflicting updates.

Balance mutations succeed only if the expected version matches the current database state.

This protects against concurrent modifications during request approval and reservation flows.

---

# API Endpoints

## Create Time-Off Request

```http
POST /time-off-requests/create
```

### Request Body

```json
{
  "employeeId": "emp-1",
  "locationId": "loc-1",
  "daysRequested": 2,
  "startDate": "2026-06-01",
  "endDate": "2026-06-02"
}
```

---

## Update Request Status

```http
POST /time-off-requests/:id/status
```

### Request Body

```json
{
  "status": "APPROVED"
}
```

Allowed statuses:

- APPROVED
    
- REJECTED
    

---

## Get Employee Balances

```http
GET /balances/:employeeId
```

---

## Batch Synchronization

```http
POST /sync/batch
```

### Request Body

```json
[
  {
    "externalId": "event-1",
    "employeeId": "emp-1",
    "locationId": "loc-1",
    "availableDays": 15,
    "eventTimestamp": "2026-06-20T00:00:00Z"
  }
]
```

---

# Design Decisions

## Why SQLite?

SQLite was selected to align with assignment requirements while keeping setup lightweight and reproducible.

---

## Why Optimistic Concurrency?

The service uses optimistic concurrency control through a `version` field on balances.

This approach:

- Prevents conflicting writes
    
- Keeps transactions simple
    
- Works well within SQLite constraints
    
- Avoids unnecessary locking complexity
    

---

## Why Reserve Balances?

Balances are reserved when requests are created rather than deducted immediately.

This ensures:

- Pending requests reduce effective availability
    
- Multiple pending requests cannot oversubscribe balances
    
- Approval flows remain deterministic
    

---

# Future Improvements

Potential future enhancements include:

- Authentication and authorization
    
- Request cancellation workflows
    
- Retry queues for failed HCM validations
    
- Audit history endpoints
    
- OpenAPI/Swagger documentation
    
- Event-driven synchronization
    
- Metrics and observability
    

---

# Author

Osama Afzal