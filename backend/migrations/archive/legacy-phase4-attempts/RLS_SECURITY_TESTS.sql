-- =============================================================================
-- Cyber Black Sentinel V1.0 - Controlled RLS & Ownership Security Test Script
-- Execute inside a transaction and ROLLBACK so zero test data persists.
-- Prerequisites: Two test auth.users UUIDs (<USER_A_UUID>, <USER_B_UUID>)
-- =============================================================================

BEGIN;

-- Test 1: Unauthenticated (anon) role must be denied SELECT on private tables
SET LOCAL ROLE anon;
-- Expected: permission denied for table incidents
-- SELECT count(*) FROM public.incidents;

-- Test 2: Authenticated User A creates & reads User A's incident
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

-- Verify User A can insert own incident (assuming UUID exists in auth.users during live test)
-- INSERT INTO public.incidents (user_id, title, description, severity, source_module)
-- VALUES ('11111111-1111-1111-1111-111111111111', 'RLS Test A', 'Owned by A', 'medium', 'manual');

-- Test 3: User A attempting to insert a record with User B's user_id must FAIL WITH CHECK
-- Expected: new row violates row-level security policy for table "incidents"
-- INSERT INTO public.incidents (user_id, title, description, severity, source_module)
-- VALUES ('22222222-2222-2222-2222-222222222222', 'Spoofed', 'Should fail', 'high', 'manual');

-- Test 4: Switch to User B and verify User B sees 0 rows of User A's incidents and cannot UPDATE/DELETE them
SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
-- SELECT count(*) FROM public.incidents WHERE user_id = '11111111-1111-1111-1111-111111111111'; -- Expected: 0

-- Test 5: Storage object path enforcement (first folder segment must match auth.uid())
-- User B attempting to select/insert under '<USER_A_UUID>/...' in storage.objects must be denied by cbs_storage_* policies.

ROLLBACK;
