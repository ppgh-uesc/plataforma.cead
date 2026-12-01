export type RoleSlug = "administrador" | "moderador" | "usuario";
export type AccountStatus = "pending" | "approved" | "rejected" | "suspended";
export type DocumentAccessScope = "all_members" | "group_only" | "restricted";
export type StorageProviderKind = "local" | "supabase" | "s3";

export interface Role {
  id: string;
  slug: RoleSlug;
  name: string;
  description: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_path: string | null;
  institution: string;
  academic_degree: string;
  research_area: string;
  bio: string;
  lattes_url: string | null;
  orcid: string | null;
  role_id: string;
  status: AccountStatus;
  approved_by: string | null;
  approved_at: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
  role?: Role;
}

export interface SiteSettings {
  id: number;
  institution_name: string;
  short_name: string;
  tagline: string;
  about_summary: string;
  history_text: string;
  objectives_text: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  updated_at?: string;
}

export interface ResearchLine {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  coordinator_name: string;
  display_order: number;
  is_active: boolean;
}

export interface Researcher {
  id: string;
  profile_id: string | null;
  full_name: string;
  role_title: string;
  category: "coordenacao" | "pesquisador" | "colaborador" | "discente";
  institution: string;
  academic_degree: string;
  research_line_id: string | null;
  research_area: string;
  bio: string;
  lattes_url: string | null;
  orcid: string | null;
  photo_url: string | null;
  display_order: number;
  is_published: boolean;
}

export interface ResearchProject {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  research_line_id: string | null;
  coordinator_name: string;
  status: "em_andamento" | "concluido" | "planejado";
  start_year: number;
  end_year: number | null;
  funding_agency: string | null;
  is_featured: boolean;
  is_published: boolean;
}

export interface Publication {
  id: string;
  title: string;
  authors: string;
  publication_type: "artigo" | "livro" | "capitulo" | "tese" | "anais" | "dossie";
  venue: string;
  year: number;
  doi: string | null;
  external_url: string | null;
  abstract: string;
  research_line_id: string | null;
  is_published: boolean;
}

export interface NewsItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  kind: "noticia" | "evento" | "chamada";
  event_date: string | null;
  event_location: string | null;
  cover_image_url: string | null;
  is_published: boolean;
  published_at: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  album: string;
  image_url: string;
  taken_at: string | null;
  is_published: boolean;
}

export interface ResearchGroup {
  id: string;
  name: string;
  slug: string;
  description: string;
  research_line_id: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

export interface ForumCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  group_id: string | null;
  display_order: number;
  is_active: boolean;
}

export interface ForumTopic {
  id: string;
  category_id: string;
  group_id: string | null;
  author_id: string;
  title: string;
  content: string;
  is_pinned: boolean;
  is_locked: boolean;
  reply_count: number;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
  author?: Pick<Profile, "id" | "full_name" | "institution" | "academic_degree" | "avatar_path">;
  category?: Pick<ForumCategory, "id" | "name" | "slug">;
}

export interface ForumPost {
  id: string;
  topic_id: string;
  author_id: string;
  parent_post_id: string | null;
  content: string;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
  author?: Pick<Profile, "id" | "full_name" | "institution" | "academic_degree" | "avatar_path">;
}

export interface DocumentCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  parent_id: string | null;
  group_id: string | null;
}

export interface DocumentRecord {
  id: string;
  title: string;
  description: string;
  category_id: string | null;
  group_id: string | null;
  access_scope: DocumentAccessScope;
  storage_provider: StorageProviderKind;
  storage_key: string;
  original_filename: string;
  extension: "pdf" | "jpg" | "jpeg" | "png" | "docx" | "xlsx" | "pptx";
  mime_type: string;
  size_bytes: number;
  checksum_sha256: string | null;
  version: number;
  uploaded_by: string;
  forum_topic_id: string | null;
  forum_post_id: string | null;
  created_at: string;
  updated_at: string;
  uploader?: Pick<Profile, "id" | "full_name" | "institution">;
  category?: Pick<DocumentCategory, "id" | "name" | "slug">;
  group?: Pick<ResearchGroup, "id" | "name" | "slug">;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: "forum_reply" | "direct_message" | "group_invite" | "account_status" | "document_shared" | "system";
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
  actor?: Pick<Profile, "id" | "full_name" | "email">;
}

export interface AtlasPointLink {
  titulo: string;
  url: string;
}

export interface AtlasPoint {
  id: string;
  nome: string;
  categoria: string;
  categoria_label: string;
  cor: string;
  lat: number;
  lon: number;
  cidade: string;
  uf: string;
  periodo: string;
  descricao: string;
  fontes: string[];
  imagem_url: string | null;
  imagem_storage_key: string | null;
  imagem_protegida: boolean;
  video_url: string | null;
  links: AtlasPointLink[];
  documentos_relacionados: string[];
  is_published: boolean;
}

export interface AtlasDocument {
  id: string;
  point_id: string | null;
  titulo: string;
  autor: string;
  ano: string;
  tipo: string;
  descricao: string;
  external_url: string | null;
  storage_provider: StorageProviderKind | null;
  storage_key: string | null;
  original_filename: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  requires_authorization: boolean;
  prevent_capture: boolean;
  is_published: boolean;
  created_at?: string;
}

export interface AtlasDownloadRequest {
  id: string;
  target_type: "document" | "point_image";
  document_id: string | null;
  point_id: string | null;
  requester_user_id: string | null;
  requester_name: string;
  requester_email: string;
  requester_institution: string;
  justification: string;
  status: "pending" | "approved" | "rejected";
  authorization_token: string;
  expires_at: string | null;
  download_count: number;
  created_at: string;
}
