-- Salvataggio dei progressi con un codice personale (progetto Supabase «Tomo», ref cpmblyunqzezamrjtlib,
-- migrazione app_inglese_progressi). Già applicato: questo file serve solo come documentazione.
-- Non c'è login, non c'è email. Il codice (12 caratteri su 32 simboli, senza I e O = 60 bit casuali) è l'unica chiave.
-- Lo schema «inglese» non è esposto dall'API: si passa solo dalle tre funzioni in «public».

create schema if not exists inglese;
revoke all on schema inglese from public, anon, authenticated;

create table inglese.progressi (
  codice text primary key
    check (codice ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$'),
  dati jsonb not null check (pg_column_size(dati) < 100000),
  aggiornato timestamptz not null default now()
);

-- Nessuna policy: la tabella non si legge né si scrive direttamente.
alter table inglese.progressi enable row level security;
revoke all on inglese.progressi from public, anon, authenticated;

create or replace function public.carica_progressi(p_codice text)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
  select dati from inglese.progressi where codice = upper(p_codice);
$$;

create or replace function public.salva_progressi(p_codice text, p_dati jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codice text := upper(p_codice);
begin
  if v_codice is null or v_codice !~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$' then
    raise exception 'codice non valido';
  end if;
  if p_dati is null or jsonb_typeof(p_dati) <> 'object' or pg_column_size(p_dati) >= 100000 then
    raise exception 'dati non validi';
  end if;

  -- Codice già presente: si aggiorna sempre.
  update inglese.progressi set dati = p_dati, aggiornato = now() where codice = v_codice;
  if found then
    return;
  end if;

  -- Codice nuovo: tetto al numero di codici.
  if (select count(*) from inglese.progressi) >= 1000 then
    raise exception 'spazio esaurito';
  end if;

  insert into inglese.progressi (codice, dati, aggiornato)
  values (v_codice, p_dati, now())
  on conflict (codice) do update
    set dati = excluded.dati, aggiornato = now();
end;
$$;

create or replace function public.elimina_progressi(p_codice text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from inglese.progressi where codice = upper(p_codice);
$$;

revoke execute on function public.carica_progressi(text) from public, authenticated;
revoke execute on function public.salva_progressi(text, jsonb) from public, authenticated;
revoke execute on function public.elimina_progressi(text) from public, authenticated;
grant execute on function public.carica_progressi(text) to anon;
grant execute on function public.salva_progressi(text, jsonb) to anon;
grant execute on function public.elimina_progressi(text) to anon;
