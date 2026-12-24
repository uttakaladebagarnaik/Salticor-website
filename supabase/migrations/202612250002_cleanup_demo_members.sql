-- SALTICOR Safe Demo Member Cleanup SQL (READ-FIRST, TRANSACTION-WRAPPED)
-- Removes ONLY the four placeholder seed rows (SLC-F002..SLC-F005) whose name is still
-- 'Name pending', email IS NULL, and user_id IS NULL.
-- PRESERVES SLC-F001 (Uttakaladeba Garnaik) and SLC-MBR-0006 (Ashirbada Barik).
-- Does NOT touch auth.users, does NOT reset sequences, does NOT reuse Member IDs.

-- STEP 1: Inspect before deleting (run this SELECT first and review output!)
select id, member_id, full_name, email, user_id, status, is_public, created_at
from public.members
where member_id in ('SLC-F001', 'SLC-F002', 'SLC-F003', 'SLC-F004', 'SLC-F005', 'SLC-MBR-0006')
order by member_id;

-- STEP 2: Safe transaction-wrapped cleanup (execute ONLY after confirming Step 1 output!)
begin;

-- Remove related demo-only verification_records first (explicit safe guard)
delete from public.verification_records
where member_id in (
  select id
  from public.members
  where member_id in ('SLC-F002', 'SLC-F003', 'SLC-F004', 'SLC-F005')
    and lower(trim(full_name)) = 'name pending'
    and email is null
    and user_id is null
);

-- Remove ONLY the four unlinked placeholder demo member rows
delete from public.members
where member_id in ('SLC-F002', 'SLC-F003', 'SLC-F004', 'SLC-F005')
  and lower(trim(full_name)) = 'name pending'
  and email is null
  and user_id is null;

-- Verify remaining records inside the transaction before committing
select member_id, full_name, status, is_public
from public.members
order by member_id;

commit;
