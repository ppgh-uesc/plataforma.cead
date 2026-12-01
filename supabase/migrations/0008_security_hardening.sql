-- Camada extra de segurança: Rate Limit persistente no PostgreSQL
-- Execute no SQL Editor do Supabase

create table if not exists public.security_rate_limits (
  key text primary key,
  hits integer not null default 1,
  window_expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_security_rate_limits_expires
  on public.security_rate_limits (window_expires_at);

alter table public.security_rate_limits enable row level security;

-- Bloqueia acesso direto via PostgREST/anon/authenticated; uso exclusivo via service_role RPC
revoke all on table public.security_rate_limits from anon, authenticated, public;

create or replace function public.check_rate_limit(
  p_key text,
  p_max_hits integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_hits integer;
begin
  if p_key is null or length(trim(p_key)) = 0 then
    return true;
  end if;

  if p_max_hits <= 0 or p_window_seconds <= 0 then
    return false;
  end if;

  -- Limpeza pontual e leve de janelas vencidas
  delete from public.security_rate_limits
  where window_expires_at < v_now - interval '1 hour';

  insert into public.security_rate_limits (key, hits, window_expires_at, updated_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_seconds), v_now)
  on conflict (key) do update
  set
    hits = case
      when public.security_rate_limits.window_expires_at <= v_now then 1
      else public.security_rate_limits.hits + 1
    end,
    window_expires_at = case
      when public.security_rate_limits.window_expires_at <= v_now
        then v_now + make_interval(secs => p_window_seconds)
      else public.security_rate_limits.window_expires_at
    end,
    updated_at = v_now
  returning hits into v_hits;

  return v_hits <= p_max_hits;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
