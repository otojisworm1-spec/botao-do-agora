export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          body: string
          category_codes: string[]
          created_at: string
          id: string
          is_active: boolean
          plan_codes: string[]
          title: string
          updated_at: string
        }
        Insert: {
          body: string
          category_codes?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          plan_codes?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          category_codes?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          plan_codes?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      activity_audit_log: {
        Row: {
          activity_id: string | null
          activity_title: string | null
          admin_id: string | null
          created_at: string
          details: Json
          id: string
          operation: string
        }
        Insert: {
          activity_id?: string | null
          activity_title?: string | null
          admin_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          operation: string
        }
        Update: {
          activity_id?: string | null
          activity_title?: string | null
          admin_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          operation?: string
        }
        Relationships: []
      }
      activity_categories: {
        Row: {
          code: string
          created_at: string
          folder_name: string | null
          icon: string
          id: string
          is_clickable: boolean
          is_public: boolean
          label: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          folder_name?: string | null
          icon?: string
          id?: string
          is_clickable?: boolean
          is_public?: boolean
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          folder_name?: string | null
          icon?: string
          id?: string
          is_clickable?: boolean
          is_public?: boolean
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      activity_events: {
        Row: {
          activity_id: string
          category_code: string
          completed: boolean
          id: string
          shown_at: string
          success: boolean | null
          user_id: string
        }
        Insert: {
          activity_id: string
          category_code: string
          completed?: boolean
          id?: string
          shown_at?: string
          success?: boolean | null
          user_id: string
        }
        Update: {
          activity_id?: string
          category_code?: string
          completed?: boolean
          id?: string
          shown_at?: string
          success?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_flow_steps: {
        Row: {
          category_code: string
          created_at: string
          fixed_item_id: string | null
          flow_id: string
          id: string
          position: number
          selection_mode: string
          step_type: string
          subcategory_id: string | null
          updated_at: string
        }
        Insert: {
          category_code: string
          created_at?: string
          fixed_item_id?: string | null
          flow_id: string
          id?: string
          position?: number
          selection_mode?: string
          step_type?: string
          subcategory_id?: string | null
          updated_at?: string
        }
        Update: {
          category_code?: string
          created_at?: string
          fixed_item_id?: string | null
          flow_id?: string
          id?: string
          position?: number
          selection_mode?: string
          step_type?: string
          subcategory_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_flow_steps_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "activity_categories"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "activity_flow_steps_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "activity_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_flow_steps_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "activity_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_flows: {
        Row: {
          category_code: string
          created_at: string
          id: string
          is_active: boolean
          is_premium: boolean
          name: string
          required_plan: string
          slug: string
          sort_order: number
          subcategory_id: string | null
          updated_at: string
        }
        Insert: {
          category_code: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_premium?: boolean
          name: string
          required_plan?: string
          slug: string
          sort_order?: number
          subcategory_id?: string | null
          updated_at?: string
        }
        Update: {
          category_code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_premium?: boolean
          name?: string
          required_plan?: string
          slug?: string
          sort_order?: number
          subcategory_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_flows_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "activity_categories"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "activity_flows_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "activity_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_items: {
        Row: {
          accent: string | null
          audio_url: string | null
          category: string
          created_at: string
          created_by: string | null
          duration_ms: number
          id: string
          is_active: boolean
          language: string
          playback_speed: number | null
          script_json: Json
          sentence_pause_ms: number | null
          speed: number | null
          status: string
          storage_path: string | null
          subcategory_id: string | null
          text: string
          timeline_json: Json
          timeline_source: string
          title: string
          updated_at: string
          voice_gender: string
        }
        Insert: {
          accent?: string | null
          audio_url?: string | null
          category: string
          created_at?: string
          created_by?: string | null
          duration_ms?: number
          id?: string
          is_active?: boolean
          language?: string
          playback_speed?: number | null
          script_json?: Json
          sentence_pause_ms?: number | null
          speed?: number | null
          status?: string
          storage_path?: string | null
          subcategory_id?: string | null
          text: string
          timeline_json?: Json
          timeline_source?: string
          title: string
          updated_at?: string
          voice_gender?: string
        }
        Update: {
          accent?: string | null
          audio_url?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          duration_ms?: number
          id?: string
          is_active?: boolean
          language?: string
          playback_speed?: number | null
          script_json?: Json
          sentence_pause_ms?: number | null
          speed?: number | null
          status?: string
          storage_path?: string | null
          subcategory_id?: string | null
          text?: string
          timeline_json?: Json
          timeline_source?: string
          title?: string
          updated_at?: string
          voice_gender?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_items_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "activity_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_subcategories: {
        Row: {
          category_code: string
          category_id: string | null
          code: string
          created_at: string
          id: string
          is_active: boolean
          is_clickable: boolean
          is_visible: boolean
          label: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          category_code: string
          category_id?: string | null
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_clickable?: boolean
          is_visible?: boolean
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category_code?: string
          category_id?: string | null
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_clickable?: boolean
          is_visible?: boolean
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_subcategories_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "activity_categories"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "activity_subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "activity_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      assistant_summaries: {
        Row: {
          behavioral_summary: string
          summary: string
          updated_at: string
          user_id: string
        }
        Insert: {
          behavioral_summary?: string
          summary?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          behavioral_summary?: string
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assistant_usage: {
        Row: {
          day_br: string
          message_count: number
          seconds_used: number
          updated_at: string
          user_id: string
        }
        Insert: {
          day_br: string
          message_count?: number
          seconds_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          day_br?: string
          message_count?: number
          seconds_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      challenge_days: {
        Row: {
          challenge_id: string
          created_at: string
          day_number: number
          flow_id: string | null
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          challenge_id: string
          created_at?: string
          day_number: number
          flow_id?: string | null
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          challenge_id?: string
          created_at?: string
          day_number?: number
          flow_id?: string | null
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_days_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenge_days_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "activity_flows"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_invites: {
        Row: {
          accepted_at: string | null
          challenge_id: string
          created_at: string
          declined_at: string | null
          id: string
          last_shown_at: string | null
          shown_count: number
          updated_at: string
          user_id: string
        }
        Insert: {
          accepted_at?: string | null
          challenge_id: string
          created_at?: string
          declined_at?: string | null
          id?: string
          last_shown_at?: string | null
          shown_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          challenge_id?: string
          created_at?: string
          declined_at?: string | null
          id?: string
          last_shown_at?: string | null
          shown_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_invites_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          created_at: string
          description: string | null
          duration_days: number
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_days?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_days?: number
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      dynamic_ui_elements: {
        Row: {
          created_at: string
          href: string
          icon: string | null
          id: string
          is_active: boolean
          label: string
          position: number
          slot: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          href: string
          icon?: string | null
          id?: string
          is_active?: boolean
          label: string
          position?: number
          slot: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          href?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          label?: string
          position?: number
          slot?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_logs: {
        Row: {
          clicked_at: string | null
          created_at: string
          delivered_at: string | null
          email_type: string
          error_message: string | null
          id: string
          idempotency_key: string | null
          metadata: Json
          opened_at: string | null
          provider_message_id: string | null
          recipient_email: string
          scheduled_for: string | null
          sent_at: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          clicked_at?: string | null
          created_at?: string
          delivered_at?: string | null
          email_type: string
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json
          opened_at?: string | null
          provider_message_id?: string | null
          recipient_email: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          clicked_at?: string | null
          created_at?: string
          delivered_at?: string | null
          email_type?: string
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json
          opened_at?: string | null
          provider_message_id?: string | null
          recipient_email?: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_settings: {
        Row: {
          app_url: string
          brand_color: string
          company_line: string
          created_at: string
          id: boolean
          logo_url: string | null
          privacy_url: string
          reply_to_email: string
          sender_email: string
          sender_name: string
          support_email: string
          support_hours: string | null
          support_url: string
          updated_at: string
        }
        Insert: {
          app_url?: string
          brand_color?: string
          company_line?: string
          created_at?: string
          id?: boolean
          logo_url?: string | null
          privacy_url?: string
          reply_to_email?: string
          sender_email?: string
          sender_name?: string
          support_email?: string
          support_hours?: string | null
          support_url?: string
          updated_at?: string
        }
        Update: {
          app_url?: string
          brand_color?: string
          company_line?: string
          created_at?: string
          id?: boolean
          logo_url?: string | null
          privacy_url?: string
          reply_to_email?: string
          sender_email?: string
          sender_name?: string
          support_email?: string
          support_hours?: string | null
          support_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      event_definitions: {
        Row: {
          created_at: string
          description: string | null
          event_category: string
          event_name: string
          event_subcategory: string | null
          id: string
          is_active: boolean
          label: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          event_category: string
          event_name: string
          event_subcategory?: string | null
          id?: string
          is_active?: boolean
          label: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          event_category?: string
          event_name?: string
          event_subcategory?: string | null
          id?: string
          is_active?: boolean
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      event_logs: {
        Row: {
          app_version: string | null
          country: string | null
          created_at: string
          event_category: string
          event_name: string
          event_subcategory: string | null
          id: string
          metadata: Json
          occurred_at: string
          platform: string
          session_id: string | null
          timezone: string | null
          user_id: string | null
        }
        Insert: {
          app_version?: string | null
          country?: string | null
          created_at?: string
          event_category?: string
          event_name: string
          event_subcategory?: string | null
          id?: string
          metadata?: Json
          occurred_at?: string
          platform?: string
          session_id?: string | null
          timezone?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          country?: string | null
          created_at?: string
          event_category?: string
          event_name?: string
          event_subcategory?: string | null
          id?: string
          metadata?: Json
          occurred_at?: string
          platform?: string
          session_id?: string | null
          timezone?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      intervals: {
        Row: {
          category_code: string
          created_at: string
          created_by: string | null
          display_text: string
          duration_seconds: number
          id: string
          internal_name: string
          is_active: boolean
          sort_order: number
          subcategory_id: string | null
          updated_at: string
        }
        Insert: {
          category_code?: string
          created_at?: string
          created_by?: string | null
          display_text?: string
          duration_seconds?: number
          id?: string
          internal_name: string
          is_active?: boolean
          sort_order?: number
          subcategory_id?: string | null
          updated_at?: string
        }
        Update: {
          category_code?: string
          created_at?: string
          created_by?: string | null
          display_text?: string
          duration_seconds?: number
          id?: string
          internal_name?: string
          is_active?: boolean
          sort_order?: number
          subcategory_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intervals_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "activity_categories"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "intervals_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "activity_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          content: string
          created_at: string
          entry_date: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          entry_date: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          entry_date?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_settings: {
        Row: {
          font: string
          icons: Json
          page_color: string
          updated_at: string
          user_id: string
        }
        Insert: {
          font?: string
          icons?: Json
          page_color?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          font?: string
          icons?: Json
          page_color?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      languages: {
        Row: {
          code: string
          is_active: boolean
          label: string
          sort_order: number
        }
        Insert: {
          code: string
          is_active?: boolean
          label: string
          sort_order?: number
        }
        Update: {
          code?: string
          is_active?: boolean
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      logs: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          event_type: string
          id: string
          recommended_activity: string | null
          time_pattern: string | null
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          event_type: string
          id?: string
          recommended_activity?: string | null
          time_pattern?: string | null
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          event_type?: string
          id?: string
          recommended_activity?: string | null
          time_pattern?: string | null
          user_id?: string
        }
        Relationships: []
      }
      media_activity_events: {
        Row: {
          category_code: string
          completed: boolean
          completed_at: string | null
          folder_key: string
          id: string
          shown_at: string
          user_id: string
          voice: string
        }
        Insert: {
          category_code: string
          completed?: boolean
          completed_at?: string | null
          folder_key: string
          id?: string
          shown_at?: string
          user_id: string
          voice?: string
        }
        Update: {
          category_code?: string
          completed?: boolean
          completed_at?: string | null
          folder_key?: string
          id?: string
          shown_at?: string
          user_id?: string
          voice?: string
        }
        Relationships: []
      }
      menu_system_items: {
        Row: {
          created_at: string
          icon: string
          id: string
          is_clickable: boolean
          is_visible: boolean
          key: string
          label: string
          required_plan: string
          requires_premium: boolean
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          is_clickable?: boolean
          is_visible?: boolean
          key: string
          label: string
          required_plan?: string
          requires_premium?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          is_clickable?: boolean
          is_visible?: boolean
          key?: string
          label?: string
          required_plan?: string
          requires_premium?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      pdf_activities: {
        Row: {
          category_code: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          sort_order: number
          storage_path: string
          title: string
          updated_at: string
        }
        Insert: {
          category_code: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          sort_order?: number
          storage_path: string
          title: string
          updated_at?: string
        }
        Update: {
          category_code?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          sort_order?: number
          storage_path?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_activities_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "activity_categories"
            referencedColumns: ["code"]
          },
        ]
      }
      plans: {
        Row: {
          code: string
          created_at: string
          features: Json
          is_active: boolean
          name: string
          price_cents: number
          sort_order: number
          stripe_price_id: string | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          features?: Json
          is_active?: boolean
          name: string
          price_cents?: number
          sort_order?: number
          stripe_price_id?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          features?: Json
          is_active?: boolean
          name?: string
          price_cents?: number
          sort_order?: number
          stripe_price_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age: number | null
          avatar_url: string | null
          created_at: string
          email: string | null
          engagement_email_consent_at: string | null
          engagement_email_unsubscribed_at: string | null
          engagement_emails_enabled: boolean
          first_challenge_completed: boolean
          first_name: string | null
          full_name: string | null
          gender: string | null
          id: string
          last_name: string | null
          last_reengagement_email_sent_at: string | null
          last_reengagement_email_stage: number | null
          onboarding_completed_at: string | null
          phone: string | null
          plus_offer_eligible_until: string | null
          transactional_emails_enabled: boolean
          updated_at: string
          username: string | null
          welcome_email_sent_at: string | null
        }
        Insert: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          engagement_email_consent_at?: string | null
          engagement_email_unsubscribed_at?: string | null
          engagement_emails_enabled?: boolean
          first_challenge_completed?: boolean
          first_name?: string | null
          full_name?: string | null
          gender?: string | null
          id: string
          last_name?: string | null
          last_reengagement_email_sent_at?: string | null
          last_reengagement_email_stage?: number | null
          onboarding_completed_at?: string | null
          phone?: string | null
          plus_offer_eligible_until?: string | null
          transactional_emails_enabled?: boolean
          updated_at?: string
          username?: string | null
          welcome_email_sent_at?: string | null
        }
        Update: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          engagement_email_consent_at?: string | null
          engagement_email_unsubscribed_at?: string | null
          engagement_emails_enabled?: boolean
          first_challenge_completed?: boolean
          first_name?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          last_name?: string | null
          last_reengagement_email_sent_at?: string | null
          last_reengagement_email_stage?: number | null
          onboarding_completed_at?: string | null
          phone?: string | null
          plus_offer_eligible_until?: string | null
          transactional_emails_enabled?: boolean
          updated_at?: string
          username?: string | null
          welcome_email_sent_at?: string | null
        }
        Relationships: []
      }
      rewards: {
        Row: {
          code: string
          config: Json
          created_at: string
          id: string
          is_active: boolean
          name: string
          type: string
          updated_at: string
        }
        Insert: {
          code: string
          config?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          type?: string
          updated_at?: string
        }
        Update: {
          code?: string
          config?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          plan_code: string
          price_id: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          plan_code: string
          price_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          plan_code?: string
          price_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      trusted_contacts: {
        Row: {
          created_at: string
          id: string
          name: string
          phone: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          phone: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          phone?: string
          user_id?: string
        }
        Relationships: []
      }
      ui_settings: {
        Row: {
          activity_voice: string
          dark_mode: boolean
          palette: string
          updated_at: string
          user_id: string
        }
        Insert: {
          activity_voice?: string
          dark_mode?: boolean
          palette?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_voice?: string
          dark_mode?: boolean
          palette?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_challenge_days: {
        Row: {
          completed_at: string
          created_at: string
          day_number: number
          id: string
          local_date: string
          user_challenge_id: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          created_at?: string
          day_number: number
          id?: string
          local_date: string
          user_challenge_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          created_at?: string
          day_number?: number
          id?: string
          local_date?: string
          user_challenge_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_challenge_days_user_challenge_id_fkey"
            columns: ["user_challenge_id"]
            isOneToOne: false
            referencedRelation: "user_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_challenges: {
        Row: {
          challenge_id: string
          completed_at: string | null
          created_at: string
          current_day: number
          id: string
          last_completed_date: string | null
          last_completed_day: number | null
          source: string
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          challenge_id: string
          completed_at?: string | null
          created_at?: string
          current_day?: number
          id?: string
          last_completed_date?: string | null
          last_completed_day?: number | null
          source?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          completed_at?: string | null
          created_at?: string
          current_day?: number
          id?: string
          last_completed_date?: string | null
          last_completed_day?: number | null
          source?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_challenges_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_rewards: {
        Row: {
          created_at: string
          id: string
          reward_id: string
          source_challenge_id: string | null
          unlocked_at: string
          updated_at: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          reward_id: string
          source_challenge_id?: string | null
          unlocked_at?: string
          updated_at?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reward_id?: string
          source_challenge_id?: string | null
          unlocked_at?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_rewards_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_rewards_source_challenge_id_fkey"
            columns: ["source_challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          app_version: string | null
          created_at: string
          duration_seconds: number
          ended_at: string | null
          id: string
          platform: string
          started_at: string
          timezone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          app_version?: string | null
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          id: string
          platform?: string
          started_at?: string
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          id?: string
          platform?: string
          started_at?: string
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_statistics: {
        Row: {
          completed_activities: number
          created_at: string
          current_streak: number
          days_since_last_activity: number
          favorite_category: string | null
          favorite_day_of_week: number | null
          favorite_hour: number | null
          favorite_subcategory: string | null
          first_login: string | null
          inactive_user: boolean
          language: string | null
          last_activity_at: string | null
          last_login: string | null
          longest_streak: number
          plan: string
          total_activities: number
          total_session_time: number
          total_sessions: number
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_activities?: number
          created_at?: string
          current_streak?: number
          days_since_last_activity?: number
          favorite_category?: string | null
          favorite_day_of_week?: number | null
          favorite_hour?: number | null
          favorite_subcategory?: string | null
          first_login?: string | null
          inactive_user?: boolean
          language?: string | null
          last_activity_at?: string | null
          last_login?: string | null
          longest_streak?: number
          plan?: string
          total_activities?: number
          total_session_time?: number
          total_sessions?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_activities?: number
          created_at?: string
          current_streak?: number
          days_since_last_activity?: number
          favorite_category?: string | null
          favorite_day_of_week?: number | null
          favorite_hour?: number | null
          favorite_subcategory?: string | null
          first_login?: string | null
          inactive_user?: boolean
          language?: string | null
          last_activity_at?: string | null
          last_login?: string | null
          longest_streak?: number
          plan?: string
          total_activities?: number
          total_session_time?: number
          total_sessions?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_subcategory_cycle: {
        Row: {
          activity_id: string
          id: string
          subcategory_id: string
          used_at: string
          user_id: string
        }
        Insert: {
          activity_id: string
          id?: string
          subcategory_id: string
          used_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          id?: string
          subcategory_id?: string
          used_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subcategory_cycle_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activity_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_subcategory_cycle_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "activity_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      event_logs_enriched: {
        Row: {
          age: number | null
          app_version: string | null
          country: string | null
          created_at: string | null
          email: string | null
          event_category: string | null
          event_name: string | null
          event_subcategory: string | null
          full_name: string | null
          gender: string | null
          id: string | null
          metadata: Json | null
          occurred_at: string | null
          plan_code: string | null
          plan_status: string | null
          platform: string | null
          session_id: string | null
          timezone: string | null
          user_created_at: string | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      analytics_activity_usage: {
        Args: {
          p_age_max?: number
          p_age_min?: number
          p_country?: string
          p_from?: string
          p_gender?: string
          p_language?: string
          p_plan?: string
          p_platform?: string
          p_to?: string
        }
        Returns: Json
      }
      analytics_assistant: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      analytics_heatmap: {
        Args: {
          p_age_max?: number
          p_age_min?: number
          p_country?: string
          p_from?: string
          p_gender?: string
          p_language?: string
          p_plan?: string
          p_platform?: string
          p_to?: string
        }
        Returns: Json
      }
      analytics_inactive_users: {
        Args: { p_limit?: number; p_min_days?: number; p_plan?: string }
        Returns: Json
      }
      analytics_overview: {
        Args: {
          p_age_max?: number
          p_age_min?: number
          p_country?: string
          p_from?: string
          p_gender?: string
          p_language?: string
          p_plan?: string
          p_platform?: string
          p_to?: string
        }
        Returns: Json
      }
      analytics_plans: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      refresh_user_statistics: { Args: never; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
