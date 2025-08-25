# Structure de la base de données Supabase

## Tables

### 1. profiles
Table pour stocker les informations des utilisateurs (liée à auth.users)

```sql
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  first_name text not null,
  last_name text not null,
  role text not null check (role in ('admin', 'manager', 'technician')),
  avatar_url text,
  phone text,
  address text
);

-- Enable RLS
alter table public.profiles enable row level security;

-- Policies
create policy "Users can view all profiles" 
on public.profiles for select 
to authenticated 
using (true);

create policy "Users can update their own profile" 
on public.profiles for update 
to authenticated 
using (auth.uid() = id);

create policy "Admins can update any profile" 
on public.profiles for update 
to authenticated 
using (
  exists (
    select 1 from profiles 
    where id = auth.uid() 
    and role = 'admin'
  )
);
```

### 2. interventions
Table pour stocker les interventions

```sql
create table public.interventions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  title text not null,
  description text not null,
  status text not null check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  client_name text not null,
  client_phone text,
  location text not null,
  technician_id uuid references public.profiles(id) on delete set null,
  manager_id uuid references public.profiles(id) on delete cascade not null,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  signature_url text,
  notes text
);

-- Enable RLS
alter table public.interventions enable row level security;

-- Policies
create policy "Technicians can view their assigned interventions"
on public.interventions for select
to authenticated
using (
  auth.uid() = technician_id or
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role in ('admin', 'manager')
  )
);

create policy "Managers and admins can create interventions"
on public.interventions for insert
to authenticated
using (
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role in ('admin', 'manager')
  )
);

create policy "Managers and admins can update interventions"
on public.interventions for update
to authenticated
using (
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role in ('admin', 'manager')
  )
);

create policy "Technicians can update their assigned interventions"
on public.interventions for update
to authenticated
using (
  auth.uid() = technician_id and
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role = 'technician'
  )
);
```

### 3. photos
Table pour stocker les photos des interventions

```sql
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  intervention_id uuid references public.interventions(id) on delete cascade not null,
  technician_id uuid references public.profiles(id) on delete cascade not null,
  storage_path text not null,
  caption text,
  stage text check (stage in ('before', 'during', 'after'))
);

-- Enable RLS
alter table public.photos enable row level security;

-- Policies
create policy "Users can view photos of their interventions"
on public.photos for select
to authenticated
using (
  exists (
    select 1 from interventions
    where id = intervention_id
    and (
      technician_id = auth.uid() or
      exists (
        select 1 from profiles
        where id = auth.uid()
        and role in ('admin', 'manager')
      )
    )
  )
);

create policy "Technicians can insert photos for their interventions"
on public.photos for insert
to authenticated
with check (
  exists (
    select 1 from interventions
    where id = intervention_id
    and technician_id = auth.uid()
  )
);

create policy "Users can delete their own photos"
on public.photos for delete
to authenticated
using (
  technician_id = auth.uid() or
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role = 'admin'
  )
);
```

### 4. tasks
Table pour stocker les tâches liées aux interventions

```sql
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  title text not null,
  description text not null,
  status text not null check (status in ('todo', 'in_progress', 'review', 'done')),
  priority text not null check (priority in ('low', 'medium', 'high')),
  due_date timestamp with time zone,
  intervention_id uuid references public.interventions(id) on delete cascade not null,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete cascade not null
);

-- Enable RLS
alter table public.tasks enable row level security;

-- Policies
create policy "Users can view all tasks"
on public.tasks for select
to authenticated
using (true);

create policy "Managers and admins can insert tasks"
on public.tasks for insert
to authenticated
with check (
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role in ('admin', 'manager')
  )
);

create policy "Users can update tasks assigned to them"
on public.tasks for update
to authenticated
using (
  assigned_to = auth.uid() or
  created_by = auth.uid() or
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role in ('admin', 'manager')
  )
);

create policy "Managers and admins can delete tasks"
on public.tasks for delete
to authenticated
using (
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role in ('admin', 'manager')
  )
);
```

### 5. documents
Table pour stocker les documents liés aux interventions

```sql
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  name text not null,
  storage_path text not null,
  file_type text not null,
  file_size bigint not null,
  intervention_id uuid references public.interventions(id) on delete cascade not null,
  uploaded_by uuid references public.profiles(id) on delete cascade not null
);

-- Enable RLS
alter table public.documents enable row level security;

-- Policies
create policy "Users can view all documents"
on public.documents for select
to authenticated
using (true);

create policy "Only managers can insert documents"
on public.documents for insert
to authenticated
with check (
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role in ('admin', 'manager')
  )
);

create policy "Users can update their own documents"
on public.documents for update
to authenticated
using (
  uploaded_by = auth.uid() or
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role = 'admin'
  )
);

create policy "Users can delete their own documents"
on public.documents for delete
to authenticated
using (
  uploaded_by = auth.uid() or
  exists (
    select 1 from profiles
    where id = auth.uid()
    and role = 'admin'
  )
);
```

## Stockage

Configurer les buckets suivants dans le stockage Supabase :

1. `avatars` : Pour les photos de profil des utilisateurs
2. `photos` : Pour les photos des interventions
3. `documents` : Pour les documents liés aux interventions

### Politiques de stockage

Pour chaque bucket, configurer les politiques suivantes :

```sql
-- Lecture
create policy "Authenticated users can view files"
on storage.objects for select
to authenticated
using (true);

-- Insertion
create policy "Users can upload their own files"
on storage.objects for insert
to authenticated
with check (
  -- Vérifier que le chemin commence par l'ID de l'utilisateur
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Mise à jour
create policy "Users can update their own files"
on storage.objects for update
to authenticated
using (
  -- Vérifier que le chemin commence par l'ID de l'utilisateur
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Suppression
create policy "Users can delete their own files"
on storage.objects for delete
to authenticated
using (
  -- Vérifier que le chemin commence par l'ID de l'utilisateur
  (storage.foldername(name))[1] = auth.uid()::text
);
```

## Fonctions

### 1. Mise à jour automatique des timestamps

```sql
create or replace function update_modified_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Appliquer le trigger à toutes les tables
create trigger update_profiles_timestamp
  before update on public.profiles
  for each row
  execute function update_modified_column();

create trigger update_interventions_timestamp
  before update on public.interventions
  for each row
  execute function update_modified_column();

create trigger update_photos_timestamp
  before update on public.photos
  for each row
  execute function update_modified_column();

create trigger update_tasks_timestamp
  before update on public.tasks
  for each row
  execute function update_modified_column();

create trigger update_documents_timestamp
  before update on public.documents
  for each row
  execute function update_modified_column();
```

### 2. Création automatique du profil lors de l'inscription

```sql
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, first_name, last_name, role)
  values (
    new.id,
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'last_name',
    coalesce(new.raw_user_meta_data->>'role', 'technician')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
```

## Configuration de l'authentification

Dans les paramètres d'authentification de Supabase :

1. Activer l'authentification par email/mot de passe
2. Désactiver la confirmation par email (sauf si requis)
3. Désactiver l'auto-inscription (les utilisateurs doivent être créés par un admin)
4. Configurer les redirections après connexion/déconnexion

## Indexes

```sql
-- Indexes pour les recherches fréquentes
create index if not exists interventions_status_idx
  on public.interventions (status);

create index if not exists interventions_technician_id_idx
  on public.interventions (technician_id);

create index if not exists tasks_status_idx
  on public.tasks (status);

create index if not exists tasks_assigned_to_idx
  on public.tasks (assigned_to);

create index if not exists tasks_due_date_idx
  on public.tasks (due_date);

-- Index pour la recherche full-text
create index if not exists interventions_search_idx
  on public.interventions
  using gin (to_tsvector('french', title || ' ' || description || ' ' || client_name || ' ' || location));
```

## Sécurité

1. Toutes les tables ont RLS activé
2. Les politiques sont restrictives par défaut
3. Les rôles sont vérifiés via la table profiles
4. Les clés étrangères assurent l'intégrité référentielle
5. Les contraintes CHECK garantissent la validité des données

## Migrations

Les migrations doivent être appliquées dans l'ordre suivant :

1. Création des tables
2. Activation de RLS
3. Création des politiques
4. Création des triggers
5. Création des indexes
6. Configuration du stockage

## Maintenance

1. Configurer des sauvegardes quotidiennes
2. Mettre en place un monitoring des performances
3. Planifier des tâches de maintenance régulières
4. Archiver les anciennes données si nécessaire