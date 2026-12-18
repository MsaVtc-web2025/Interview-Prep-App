-- MSA-VTC (Muniseva Ashram Vocational Training Centre) - Interview Prep
-- ONE-TIME clean-up for the Student / Visitor sign-up (December 2026).
--
-- What it does:
--   * keeps the sign-up code D9TTDC26 (shown D9TT-DC26) as the STUDENT code,
--     and every student who joined with it, with all their results
--   * DELETES every other student - added on the admin page with a personal
--     code, or joined with any other sign-up code - and ALL their results,
--     phones and AI counts (on delete cascade)
--   * DELETES every other sign-up code
--
-- It cannot be undone. Before running it:
--   1. Run schema.sql again (it adds the category and enrollment columns).
--   2. On the admin page press "Download a backup" and keep the file.
--   3. Run PART 1 alone and read the counts. Only then run PART 2.

-- ---------------------------------------------------------------- PART 1: look first
select 'students kept (joined with D9TT-DC26)' as what, count(*) as n
  from public.students s join public.signup_codes c on c.id = s.signup_code_id
 where c.code = 'D9TTDC26'
union all
select 'students DELETED', count(*)
  from public.students s
 where s.signup_code_id is distinct from (select id from public.signup_codes where code = 'D9TTDC26')
union all
select 'sign-up codes DELETED', count(*)
  from public.signup_codes where code <> 'D9TTDC26';

-- ---------------------------------------------------------------- PART 2: the clean-up
-- Stops without changing anything if D9TT-DC26 is not there, so a typo can
-- never delete every student.
begin;

do $$
begin
  if not exists (select 1 from public.signup_codes where code = 'D9TTDC26') then
    raise exception 'Sign-up code D9TTDC26 not found - nothing was changed';
  end if;
end $$;

delete from public.students
 where signup_code_id is distinct from (select id from public.signup_codes where code = 'D9TTDC26');

delete from public.signup_codes where code <> 'D9TTDC26';

update public.signup_codes
   set category = 'student', label = 'Students', daily_ai_limit = 150, active = true
 where code = 'D9TTDC26';

-- The students kept are students; each phone asks them once for the month
-- and year they enrolled and their trade (enroll_month is still empty)
update public.students set category = 'student'
 where signup_code_id = (select id from public.signup_codes where code = 'D9TTDC26');

commit;
