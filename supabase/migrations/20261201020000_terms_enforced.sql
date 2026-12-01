-- A-08 (the cloud audit, 1 December 2026): the Terms are enforced by the database, not only by the page.
-- When the Terms or the Privacy Notice change (current_terms()), a player who has not accepted the new version can
-- read their own data and accept, but nothing they send is stored until they do: every write a player makes to
-- their progress, finds, settings or predictions is refused. The owner's tools (no player signed in) are not affected.

create function public.require_current_terms() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and exists (select 1 from public.profiles
                                        where user_id = auth.uid() and terms_version is distinct from public.current_terms()) then
    raise exception 'Please accept the new Terms of Use and Privacy Notice first.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
revoke execute on function public.require_current_terms() from public, anon, authenticated;

create trigger require_current_terms before insert or update on public.progress
  for each row execute function public.require_current_terms();
create trigger require_current_terms before insert or update on public.finds
  for each row execute function public.require_current_terms();
create trigger require_current_terms before insert or update on public.preferences
  for each row execute function public.require_current_terms();
create trigger require_current_terms before insert or update on public.predictions
  for each row execute function public.require_current_terms();
