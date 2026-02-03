# Test Suite for Home Asset Management

This directory contains unit tests for the Home Asset Management API.

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode (re-runs on file changes)
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

## Test Structure

The test suite covers:

### Asset Endpoints
- ✅ Create asset (with validation)
- ✅ Get all assets
- ✅ Get single asset
- ✅ Update asset
- ✅ Delete asset
- ✅ Error handling (404, validation)

### Maintenance Endpoints
- ✅ Schedule maintenance
- ✅ Get maintenance for asset
- ✅ Get all scheduled maintenance
- ✅ Complete maintenance (non-recurring)
- ✅ Complete recurring maintenance (creates next occurrence)
- ✅ Update maintenance
- ✅ Delete maintenance
- ✅ Error handling (404, validation, business rules)

## Test Data

Tests use a separate `test-data.json` file and `test-uploads/` directory to avoid interfering with production data. These are automatically cleaned up after tests run.

## Coverage

Run `npm run test:coverage` to see code coverage metrics. Aim for high coverage of critical business logic.
