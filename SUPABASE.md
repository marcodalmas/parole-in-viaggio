# Sincronizzare i progressi tra i telefoni (facoltativo)

Senza questi passi il gioco funziona lo stesso: i progressi restano sul telefono.

## 1. In Supabase, una volta sola

Apri **SQL Editor → New query**, incolla tutto e premi **Run**. Va bene un progetto che hai già: si aggiungono una tabella e due funzioni, il resto non viene toccato.

```sql
create table if not exists public.parole_viaggio (
  codice text primary key,
  dati jsonb not null,
  aggiornato timestamptz not null default now()
);

-- Nessuno legge o scrive la tabella direttamente: si passa solo dalle funzioni, che chiedono il codice.
alter table public.parole_viaggio enable row level security;
revoke all on public.parole_viaggio from anon, authenticated;

create or replace function public.parole_leggi(codice text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select t.dati from public.parole_viaggio t where t.codice = $1;
$$;

create or replace function public.parole_salva(codice text, dati jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if length($1) < 32 or length($1) > 64 or length($2::text) > 100000 then
    raise exception 'dati non validi';
  end if;
  insert into public.parole_viaggio as t (codice, dati) values ($1, $2)
  on conflict on constraint parole_viaggio_pkey do update set dati = excluded.dati, aggiornato = now();
end;
$$;

revoke all on function public.parole_leggi(text), public.parole_salva(text, jsonb) from public;
grant execute on function public.parole_leggi(text), public.parole_salva(text, jsonb) to anon;
```

## 2. Sul primo telefono

Nel gioco apri le impostazioni in alto → **Sincronizzazione**, inserisci l'indirizzo del progetto (`https://….supabase.co`) e la chiave **publishable** (`sb_publishable_…`), poi **Collega**. Mai la chiave *secret*.

## 3. Sugli altri telefoni

Sul primo tocca **Copia il codice** e mandalo in famiglia; sugli altri incollalo nella stessa schermata. Da lì in poi è automatico: all'apertura, al ritorno nel gioco e dopo ogni livello.

Indirizzo, chiave e codice restano sui telefoni e non sono in questo repository.
