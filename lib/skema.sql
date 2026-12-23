create table if not exists ruang (kunci text primary key, kode text not null unique, kode_lahir timestamptz not null default now(), dipakai timestamptz not null default now());
create table if not exists hadir (ruang text not null references ruang on delete cascade, id text not null, samb text not null, sesi text not null, nama text not null, jenis text not null, urut bigserial, sejak timestamptz not null default now(), primary key (ruang, id));
create table if not exists batas (kunci text primary key, jumlah int not null, habis timestamptz not null);
