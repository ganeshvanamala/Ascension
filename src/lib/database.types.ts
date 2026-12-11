// Generated from the local PostgreSQL catalog after all Ascension migrations.
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined }

type Table<Row, Optional extends keyof Row> = {
  Row: Row
  Insert: Omit<Row, Optional> & Partial<Pick<Row, Optional>>
  Update: Partial<Row>
  Relationships: []
}
type Rpc<Args = Record<never, never>, Returns = Json> = { Args: Args; Returns: Returns }
export type Database = {
  public: {
    Tables: {
      account_deletion_requests: Table<{
        id: string
        requester_id: string | null
        created_at: string
        updated_at: string
      }, 'id' | 'requester_id' | 'created_at' | 'updated_at'>
      achievements: Table<{
        id: string
        portfolio_id: string
        entry_key: string
        kind: string
        content: Json
        display_order: number
        visible: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'visible' | 'created_at' | 'updated_at'>
      audit_logs: Table<{
        id: string
        actor_id: string | null
        target_id: string | null
        action: string
        created_at: string
        updated_at: string
      }, 'id' | 'actor_id' | 'target_id' | 'created_at' | 'updated_at'>
      avatars: Table<{
        id: string
        owner_id: string
        appearance: Json
        created_at: string
        updated_at: string
      }, 'id' | 'appearance' | 'created_at' | 'updated_at'>
      education: Table<{
        id: string
        portfolio_id: string
        entry_key: string
        kind: string
        content: Json
        display_order: number
        visible: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'visible' | 'created_at' | 'updated_at'>
      experience: Table<{
        id: string
        portfolio_id: string
        entry_key: string
        kind: string
        content: Json
        display_order: number
        visible: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'visible' | 'created_at' | 'updated_at'>
      leadership: Table<{
        id: string
        portfolio_id: string
        entry_key: string
        kind: string
        content: Json
        display_order: number
        visible: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'visible' | 'created_at' | 'updated_at'>
      media_assets: Table<{
        id: string
        owner_id: string
        bucket: string
        path: string
        label: string
        mime: string
        size_bytes: number
        published: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'published' | 'created_at' | 'updated_at'>
      platform_settings: Table<{
        id: string
        singleton: boolean
        online_enabled: boolean
        maintenance: boolean
        registration_enabled: boolean
        max_seekers: number
        max_npcs: number
        lease_seconds: number
        announcement: string
        created_at: string
        updated_at: string
      }, 'id' | 'singleton' | 'online_enabled' | 'maintenance' | 'registration_enabled' | 'max_seekers' | 'max_npcs' | 'lease_seconds' | 'announcement' | 'created_at' | 'updated_at'>
      portfolio_publications: Table<{
        id: string
        slug: string
        content: Json
        draft_revision: number
        created_at: string
        updated_at: string
      }, 'created_at' | 'updated_at'>
      portfolios: Table<{
        id: string
        slug: string
        owner_id: string | null
        profile: Json
        highlight: Json
        archives: Json
        revision: number
        created_at: string
        updated_at: string
      }, 'id' | 'owner_id' | 'profile' | 'highlight' | 'archives' | 'revision' | 'created_at' | 'updated_at'>
      profiles: Table<{
        id: string
        username: string | null
        data: Json
        visibility: string
        status: string
        created_at: string
        updated_at: string
      }, 'username' | 'data' | 'visibility' | 'status' | 'created_at' | 'updated_at'>
      projects: Table<{
        id: string
        portfolio_id: string
        entry_key: string
        kind: string
        content: Json
        display_order: number
        visible: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'visible' | 'created_at' | 'updated_at'>
      realm_memberships: Table<{
        id: string
        user_id: string
        client_id: string
        expires_at: string
        created_at: string
        updated_at: string
      }, 'id' | 'created_at' | 'updated_at'>
      reports: Table<{
        id: string
        reporter_id: string | null
        subject_id: string | null
        reason: string
        status: string
        created_at: string
        updated_at: string
      }, 'id' | 'reporter_id' | 'subject_id' | 'status' | 'created_at' | 'updated_at'>
      seeker_publications: Table<{
        id: string
        username: string
        data: Json
        appearance: Json
        created_at: string
        updated_at: string
      }, 'created_at' | 'updated_at'>
      skills: Table<{
        id: string
        portfolio_id: string
        entry_key: string
        kind: string
        content: Json
        display_order: number
        visible: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'visible' | 'created_at' | 'updated_at'>
      user_roles: Table<{
        id: string
        user_id: string
        role: string
        created_at: string
        updated_at: string
      }, 'id' | 'role' | 'created_at' | 'updated_at'>
      vision: Table<{
        id: string
        portfolio_id: string
        entry_key: string
        kind: string
        content: Json
        display_order: number
        visible: boolean
        created_at: string
        updated_at: string
      }, 'id' | 'visible' | 'created_at' | 'updated_at'>
    }
    Views: Record<never, never>
    Functions: {
      creator_draft: Rpc<Record<never, never>, Json>
      creator_overview: Rpc<Record<never, never>, Json>
      creator_reports: Rpc<Record<never, never>, Json>
      creator_seekers: Rpc<{ p_query?: string }, Json>
      delete_my_seeker_profile: Rpc<Record<never, never>, undefined>
      forget_media: Rpc<{ p_path: string }, undefined>
      join_realm: Rpc<{ p_client: string }, Json>
      leave_realm: Rpc<{ p_client: string }, undefined>
      moderate_seeker: Rpc<{ p_id: string; p_action: string }, undefined>
      my_account: Rpc<Record<never, never>, Json>
      my_media: Rpc<{ p_bucket: string }, Json>
      publish_portfolio: Rpc<{ p_expected: number }, Json>
      publish_seeker: Rpc<{ p_publish: boolean }, Json>
      realm_roster: Rpc<{ p_client: string }, Json>
      realm_settings: Rpc<Record<never, never>, Json>
      seeker_studio_access: Rpc<Record<never, never>, boolean>
      portfolio_access: Rpc<{ p_username: string }, Json>
      seeker_identity: Rpc<{ p_subject: string }, Json>
      search_seekers: Rpc<{ p_query: string }, Json>
      my_friend_requests: Rpc<Record<never, never>, Json>
      my_friends: Rpc<Record<never, never>, Json>
      send_friend_request: Rpc<{ p_subject: string }, Json>
      cancel_friend_request: Rpc<{ p_request: string }, undefined>
      respond_friend_request: Rpc<{ p_request: string; p_accept: boolean }, undefined>
      remove_friend: Rpc<{ p_subject: string }, undefined>
      block_seeker: Rpc<{ p_subject: string; p_block: boolean }, undefined>
      set_seeker_visibility: Rpc<{ p_visibility: string }, Json>
      register_media: Rpc<{ p_bucket: string; p_path: string; p_label: string }, Json>
      report_seeker: Rpc<{ p_subject: string; p_reason: string }, undefined>
      request_account_deletion: Rpc<Record<never, never>, undefined>
      review_report: Rpc<{ p_id: string; p_status: string }, undefined>
      save_creator_draft: Rpc<{ p_document: Json; p_expected: number }, Json>
      save_platform_settings: Rpc<{ p_settings: Json }, Json>
      save_seeker: Rpc<{ p_username: string; p_data: Json; p_avatar: Json }, Json>
      seeker_username_available: Rpc<{ p_username: string }, boolean>
      claim_seeker_username: Rpc<{ p_username: string }, Json>
      preview_seeker_journey: Rpc<{ p_username: string }, Json>
      stage_owner_invite: Rpc<{ p_user: string; p_email: string }, string>
    }
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
