create policy admin_bootstrap_state_deny_all
 on private.admin_bootstrap_state for all to anon,authenticated
 using(false) with check(false);

create policy verification_expiry_notifications_deny_all
 on public.verification_expiry_notifications for all to anon,authenticated
 using(false) with check(false);
