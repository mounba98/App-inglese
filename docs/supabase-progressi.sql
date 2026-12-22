-- Salvataggio dei progressi con un codice personale (progetto Supabase xzxfimkxyvfwrlqoxucj).
-- Già applicato: questo file serve solo come documentazione. Non c'è login, non c'è email.
-- Il codice (12 caratteri su 32 simboli, senza I e O = 60 bit casuali) è l'unica chiave.

create table public.progressi (
  codice text primary key
    check (codice ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$'),
  dati jsonb not null check (pg_column_size(dati) < 200000),
  aggiornato timestamptz not null default now()
);

-- Nessuna policy e nessun permesso: la tabella non si legge né si scrive direttamente.
alter table public.progressi enable row level security;
revoke all on public.progressi from anon, authenticated;

create or replace function public.salva_progressi(p_codice text, p_dati jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.progressi (codice, dati, aggiornato)
  values (upper(p_codice), p_dati, now())
  on conflict (codice) do update
    set dati = excluded.dati, aggiornato = now();
end;
$$;

create or replace function public.carica_progressi(p_codice text)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
  select dati from public.progressi where codice = upper(p_codice);
$$;

revoke all on function public.salva_progressi(text, jsonb) from public;
revoke all on function public.carica_progressi(text) from public;
grant execute on function public.salva_progressi(text, jsonb) to anon;
grant execute on function public.carica_progressi(text) to anon;

-- Cancellazione della copia online (a richiesta, da Impostazioni → «Cancella la copia online»).
-- DA APPLICARE al database dal coordinatore: l'app la chiama con POST rpc/elimina_progressi {"p_codice": "..."}.
create or replace function public.elimina_progressi(p_codice text) returns void language sql security definer set search_path = '' as $$ delete from public.progressi where codice = upper(p_codice); $$;
revoke all on function public.elimina_progressi(text) from public, authenticated;
grant execute on function public.elimina_progressi(text) to anon;
