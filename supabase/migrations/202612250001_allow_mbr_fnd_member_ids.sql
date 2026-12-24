-- Allow both legacy (SLC-F001, SLC-M0006) and ecosystem (SLC-FND-0001, SLC-MBR-0006, SLC-MBR-0007+)
-- Member ID formats on public.members without altering any existing member rows or unrelated constraints.

alter table public.members
  drop constraint if exists members_member_id_check;

alter table public.members
  add constraint members_member_id_check
  check (member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|MBR)-[0-9]{4,6})$');
