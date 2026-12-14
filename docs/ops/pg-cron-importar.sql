-- Importação de ATs do Pipedrive a cada 15 min pelo Supabase (pg_cron + pg_net), no lugar do
-- schedule do GitHub Actions, que nunca disparou neste repositório (2026-12-14).
-- Rodar uma vez no banco de produção (SQL editor do Supabase ou psql com DIRECT_URL). Idempotente.
-- A senha NÃO fica aqui: o mesmo valor de CRON_SECRET da Vercel vai no Vault, uma vez:
--   select vault.create_secret('<CRON_SECRET>', 'outbound_cron_secret');
-- Trocar depois: select vault.update_secret((select id from vault.secrets where name = 'outbound_cron_secret'), '<novo>');

create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Chama a rota; sem o secret no Vault não faz nada. pg_net é assíncrono: a resposta fica em net._http_response.
create or replace function private.pipedrive_import_tick() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'outbound_cron_secret';
  if secret is null then
    raise notice 'outbound_cron_secret ausente no Vault: importação não chamada';
    return null;
  end if;
  return net.http_get(
    url := 'https://outbound-ntec.vercel.app/api/public/pipedrive/importar',
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret),
    timeout_milliseconds := 300000
  );
end $$;
revoke all on function private.pipedrive_import_tick() from public, anon, authenticated;

select cron.schedule('pipedrive-importar', '*/15 * * * *', 'select private.pipedrive_import_tick()');

-- Conferir:
--   select jobid, schedule, active from cron.job where jobname = 'pipedrive-importar';
--   select status, start_time, return_message from cron.job_run_details order by start_time desc limit 5;
--   select status_code, left(content, 200), created from net._http_response order by created desc limit 5;
-- Desligar: select cron.unschedule('pipedrive-importar');
