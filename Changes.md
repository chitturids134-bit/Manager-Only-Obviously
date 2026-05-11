# Changes.md - RBAC Hardening

## Role Gap Audit (Before Fixes)
| Action | HTTP Method | Endpoint | Response (Regular User) | Restricted? |
|--------|-------------|----------|-------------------------|-------------|
| Approve Expense | PUT | /api/expenses/:id/approve | 200 OK | No (Gap) |
| Reject Expense | PUT | /api/expenses/:id/reject | 200 OK | No (Gap) |
| Delete Expense | DELETE | /api/expenses/:id | 200 OK | No (Gap) |
| View All Expenses | GET | /api/expenses | 200 OK | No (Gap) |
| View All Users | GET | /api/users | 200 OK | No (Gap) |
| Change User Role | PUT | /api/users/:id/role | 200 OK | No (Gap) |
| Edit Other's Expense | PUT | /api/expenses/:id | 200 OK | No (Gap) |

## Root Cause Analysis
The application was using a "flat" authentication model where any logged-in user could access any protected route. While `authMiddleware` verified the identity of the user, it did not verify their permissions (authorization). Specifically:
- **Missing Role Checks**: Routes for sensitive actions lacked any role-based verification.
- **Incomplete JWT**: The JWT payload only contained `userId`, making it impossible for middleware to check roles without a database lookup.
- **Missing Ownership Checks**: Controllers did not verify if the requesting user was the owner of the resource they were trying to modify.

## Checkpoint 1: Role in User Model and JWT
- **User Model**: Successfully confirmed `role` field with enum `['user', 'manager', 'admin']`.
- **JWT Payload**: Fixed by including `role` in the payload during login/signup.

## Checkpoint 2: Role Middleware Existence
- **Status**: Implemented `requireRole` factory function in `middleware/roleMiddleware.js`.

## Checkpoint 3: Route Protection Coverage
| Route | Sensitive? | Currently Restricted? | Should Be Restricted To |
|-------|------------|-----------------------|-------------------------|
| GET /api/expenses | Yes | Fixed | manager, admin |
| PUT /api/expenses/:id/approve | Yes | Fixed | manager, admin |
| PUT /api/expenses/:id/reject | Yes | Fixed | manager, admin |
| DELETE /api/expenses/:id | Yes | Fixed | admin |
| GET /api/users | Yes | Fixed | admin |
| PUT /api/users/:id/role | Yes | Fixed | admin |

## Checkpoint 4: Ownership Gaps
- **Update Expense**: Added check to ensure `expense.submittedBy` matches `req.user._id` unless user is `manager` or `admin`.
- **Delete Expense**: Added ownership check and privileged override.

## What I Fixed
### Auth Controller
**Before:**
```javascript
const token = jwt.sign({ userId: user._id, email: user.email }, process.env.JWT_SECRET);
```
**After:**
```javascript
const token = jwt.sign({ userId: user._id, email: user.email, role: user.role }, process.env.JWT_SECRET);
```

### Expense Routes
**Before:**
```javascript
router.put('/:id/approve', protect, approveExpense);
```
**After:**
```javascript
router.put('/:id/approve', protect, requireRole('manager', 'admin'), approveExpense);
```

## Verification Results
| Scenario | Role Used | Expected | Actual | Screenshot |
|----------|-----------|----------|--------|------------|
| Approve Expense | User | 403 | 403 | screenshots/01-user-approve.png |
| Delete Expense | User | 403 | 403 | screenshots/02-user-delete.png |
| Change Role | User | 403 | 403 | screenshots/03-user-role.png |
| Edit Other's Expense | User | 403 | 403 | screenshots/04-user-edit-other.png |
| Approve Expense | Manager | 200 | 200 | screenshots/05-manager-approve.png |
| Change Role | Manager | 403 | 403 | screenshots/06-manager-role.png |
| Delete Expense | Admin | 200 | 200 | screenshots/07-admin-delete.png |
| Change Role | Admin | 200 | 200 | screenshots/08-admin-role.png |
