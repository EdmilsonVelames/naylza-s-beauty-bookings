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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          checkout_key: string | null
          client_package_id: string | null
          created_at: string
          created_by: string | null
          format_name: string
          guest_name: string
          guest_phone: string
          id: string
          paid_cents: number
          payment_method: string
          professional_id: string
          reminder_claimed_at: string | null
          reminder_error: string | null
          reminder_message_id: string | null
          reminder_sent_at: string | null
          service_id: string
          starts_at: string
          status: string
          total_cents: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checkout_key?: string | null
          client_package_id?: string | null
          created_at?: string
          created_by?: string | null
          format_name?: string
          guest_name?: string
          guest_phone?: string
          id?: string
          paid_cents?: number
          payment_method?: string
          professional_id: string
          reminder_claimed_at?: string | null
          reminder_error?: string | null
          reminder_message_id?: string | null
          reminder_sent_at?: string | null
          service_id: string
          starts_at: string
          status?: string
          total_cents?: number
          user_id: string
        }
        Update: {
          checkout_key?: string | null
          client_package_id?: string | null
          created_at?: string
          created_by?: string | null
          format_name?: string
          guest_name?: string
          guest_phone?: string
          id?: string
          paid_cents?: number
          payment_method?: string
          professional_id?: string
          reminder_claimed_at?: string | null
          reminder_error?: string | null
          reminder_message_id?: string | null
          reminder_sent_at?: string | null
          service_id?: string
          starts_at?: string
          status?: string
          total_cents?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_client_package_id_fkey"
            columns: ["client_package_id"]
            isOneToOne: false
            referencedRelation: "client_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_slots: {
        Row: {
          id: string
          professional_id: string
          reason: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          professional_id: string
          reason?: string
          starts_at: string
        }
        Update: {
          id?: string
          professional_id?: string
          reason?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_slots_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      client_deposit_overrides: {
        Row: {
          percent: number | null
          required: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          percent?: number | null
          required: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          percent?: number | null
          required?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_notes: {
        Row: {
          client_key: string
          notes: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_key: string
          notes?: string
          phone?: string
          updated_at?: string
        }
        Update: {
          client_key?: string
          notes?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      client_packages: {
        Row: {
          appointment_id: string | null
          created_at: string
          expires_at: string
          id: string
          package_service_id: string
          quantities: NonNullable<Json>
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          package_service_id: string
          quantities?: NonNullable<Json>
          starts_at?: string
          user_id: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          package_service_id?: string
          quantities?: NonNullable<Json>
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_packages_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_packages_package_service_id_fkey"
            columns: ["package_service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      package_items: {
        Row: {
          id: string
          interval_days: number
          package_service_id: string
          quantity: number
          service_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          interval_days?: number
          package_service_id: string
          quantity?: number
          service_id: string
        }
        Update: {
          id?: string
          interval_days?: number
          package_service_id?: string
          quantity?: number
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "package_items_package_service_id_fkey"
            columns: ["package_service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          appointment_id: string
          checkout_url: string | null
          created_at: string
          id: string
          kind: string
          payment_method: string
          preference_id: string | null
          processing_started_at: string | null
          provider: string
          provider_payment_id: string | null
          reconciliation_required: boolean
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          appointment_id: string
          checkout_url?: string | null
          created_at?: string
          id?: string
          kind?: string
          payment_method?: string
          preference_id?: string | null
          processing_started_at?: string | null
          provider?: string
          provider_payment_id?: string | null
          reconciliation_required?: boolean
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          appointment_id?: string
          checkout_url?: string | null
          created_at?: string
          id?: string
          kind?: string
          payment_method?: string
          preference_id?: string | null
          processing_started_at?: string | null
          provider?: string
          provider_payment_id?: string | null
          reconciliation_required?: boolean
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_auth_attempts: {
        Row: {
          attempts: number
          key_hash: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          key_hash: string
          window_started_at?: string
        }
        Update: {
          attempts?: number
          key_hash?: string
          window_started_at?: string
        }
        Relationships: []
      }
      professional_days_off: {
        Row: {
          day: string
          professional_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          professional_id: string
        }
        Update: {
          day?: string
          professional_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_days_off_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_days_on: {
        Row: {
          day: string
          professional_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          professional_id: string
        }
        Update: {
          day?: string
          professional_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_days_on_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_services: {
        Row: {
          professional_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          professional_id: string
          service_id: string
        }
        Update: {
          professional_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_services_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_weekly_off: {
        Row: {
          professional_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          professional_id: string
          weekday: number
        }
        Update: {
          professional_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "professional_weekly_off_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      professionals: {
        Row: {
          active: boolean
          allow_past_closing: boolean | null
          break_end: string | null
          break_start: string | null
          close_time: string | null
          commission_percent: number
          id: string
          image_url: string
          name: string
          open_time: string | null
          specialty: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allow_past_closing?: boolean | null
          break_end?: string | null
          break_start?: string | null
          close_time?: string | null
          commission_percent?: number
          id?: string
          image_url?: string
          name: string
          open_time?: string | null
          specialty?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          allow_past_closing?: boolean | null
          break_end?: string | null
          break_start?: string | null
          close_time?: string | null
          commission_percent?: number
          id?: string
          image_url?: string
          name?: string
          open_time?: string | null
          specialty?: string
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string
          created_at?: string
          email?: string
          full_name?: string
          id: string
          phone?: string
        }
        Update: {
          avatar_url?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string
        }
        Relationships: []
      }
      promotions: {
        Row: {
          active: boolean
          badge_text: string
          color: string
          created_at: string
          description: string
          discount_type: string
          discount_value: number
          end_time: string | null
          ends_on: string | null
          id: string
          service_ids: string[]
          show_banner: boolean
          start_time: string | null
          starts_on: string | null
          title: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          badge_text?: string
          color?: string
          created_at?: string
          description?: string
          discount_type?: string
          discount_value?: number
          end_time?: string | null
          ends_on?: string | null
          id?: string
          service_ids?: string[]
          show_banner?: boolean
          start_time?: string | null
          starts_on?: string | null
          title: string
          weekdays?: number[]
        }
        Update: {
          active?: boolean
          badge_text?: string
          color?: string
          created_at?: string
          description?: string
          discount_type?: string
          discount_value?: number
          end_time?: string | null
          ends_on?: string | null
          id?: string
          service_ids?: string[]
          show_banner?: boolean
          start_time?: string | null
          starts_on?: string | null
          title?: string
          weekdays?: number[]
        }
        Relationships: []
      }
      rooms: {
        Row: {
          active: boolean
          created_at: string
          description: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      salon_settings: {
        Row: {
          allow_past_closing: boolean
          break_end: string
          break_start: string
          close_time: string
          deposit_percent: number
          deposit_required: boolean
          font_body: string
          font_display: string
          font_scale: number
          home_content: NonNullable<Json>
          id: boolean
          logo_color: string
          logo_icon: string
          logo_image: string
          open_time: string
          slot_minutes: number
          theme_accent: string
          theme_dark_bg: string
          theme_dark_fg: string
          theme_light_bg: string
          theme_light_fg: string
          theme_primary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_past_closing?: boolean
          break_end?: string
          break_start?: string
          close_time?: string
          deposit_percent?: number
          deposit_required?: boolean
          font_body?: string
          font_display?: string
          font_scale?: number
          home_content?: NonNullable<Json>
          id?: boolean
          logo_color?: string
          logo_icon?: string
          logo_image?: string
          open_time?: string
          slot_minutes?: number
          theme_accent?: string
          theme_dark_bg?: string
          theme_dark_fg?: string
          theme_light_bg?: string
          theme_light_fg?: string
          theme_primary?: string
          updated_at?: string
        }
        Update: {
          allow_past_closing?: boolean
          break_end?: string
          break_start?: string
          close_time?: string
          deposit_percent?: number
          deposit_required?: boolean
          font_body?: string
          font_display?: string
          font_scale?: number
          home_content?: NonNullable<Json>
          id?: boolean
          logo_color?: string
          logo_icon?: string
          logo_image?: string
          open_time?: string
          slot_minutes?: number
          theme_accent?: string
          theme_dark_bg?: string
          theme_dark_fg?: string
          theme_light_bg?: string
          theme_light_fg?: string
          theme_primary?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_categories: {
        Row: {
          created_at: string
          hidden: boolean
          id: string
          image_url: string
          name: string
          position: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hidden?: boolean
          id?: string
          image_url?: string
          name: string
          position?: number
        }
        Update: {
          created_at?: string
          hidden?: boolean
          id?: string
          image_url?: string
          name?: string
          position?: number
        }
        Relationships: []
      }
      service_formats: {
        Row: {
          created_at: string
          id: string
          image_url: string
          name: string
          position: number
          service_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string
          name: string
          position?: number
          service_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          name?: string
          position?: number
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_formats_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          category: string
          category_id: string | null
          created_at: string
          description: string
          duration_min: number
          id: string
          image_url: string
          name: string
          package_days: number
          position: number
          price_cents: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          category_id?: string | null
          created_at?: string
          description?: string
          duration_min?: number
          id?: string
          image_url?: string
          name: string
          package_days?: number
          position?: number
          price_cents?: number
        }
        Update: {
          active?: boolean
          category?: string
          category_id?: string | null
          created_at?: string
          description?: string
          duration_min?: number
          id?: string
          image_url?: string
          name?: string
          package_days?: number
          position?: number
          price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      booking_available: {
        Args: {
          _exclude?: string
          _professional: string
          _service: string
          _start: string
        }
        Returns: boolean
      }
      booking_busy: {
        Args: { _from: string; _professional: string; _to: string }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      booking_intervals: {
        Args: { _from: string; _professional: string; _to: string }
        Returns: {
          blocked: boolean
          ends_at: string
          starts_at: string
        }[]
      }
      claim_balance_checkout: {
        Args: { _appointment: string }
        Returns: {
          amount_cents: number
          appointment_id: string
          checkout_url: string | null
          created_at: string
          id: string
          kind: string
          payment_method: string
          preference_id: string | null
          processing_started_at: string | null
          provider: string
          provider_payment_id: string | null
          reconciliation_required: boolean
          status: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_phone_auth_attempt: {
        Args: { _key: string; _limit: number }
        Returns: boolean
      }
      confirm_deposit_manual: {
        Args: { _appointment_id: string; _method: string }
        Returns: undefined
      }
      deposit_percent_for: { Args: { _user_id: string }; Returns: number }
      deposit_required_for: { Args: { _user_id: string }; Returns: boolean }
      edit_appointment: {
        Args: {
          _appointment: string
          _format?: string
          _service: string
          _total: number
        }
        Returns: undefined
      }
      finalize_provider_payment: {
        Args: {
          _amount: number
          _method: string
          _payment: string
          _provider_id: string
          _status: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_client_of_professional: {
        Args: { _client: string; _user_id: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      my_professional: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
        }[]
      }
      normalize_login_phone: { Args: { _phone: string }; Returns: string }
      package_remaining: {
        Args: { _cp: string; _service: string }
        Returns: number
      }
      phone_profile_ids: {
        Args: { _phone: string }
        Returns: {
          id: string
        }[]
      }
      professional_id_of: { Args: { _user_id: string }; Returns: string }
      professionals_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          allow_past_closing: boolean | null
          break_end: string | null
          break_start: string | null
          close_time: string | null
          commission_percent: number
          id: string
          image_url: string
          name: string
          open_time: string | null
          specialty: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "professionals"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      register_manual_payment: {
        Args: {
          _amount_cents: number
          _appointment_id: string
          _method: string
        }
        Returns: undefined
      }
      reservation_conflict: {
        Args: {
          _allow_earlier: boolean
          _busy_end: string
          _busy_start: string
          _finish: string
          _start: string
        }
        Returns: boolean
      }
      schedule_package_followups: {
        Args: { _appointment: string }
        Returns: number
      }
      set_deposit_required: { Args: { _value: boolean }; Returns: undefined }
      set_professional_hours: {
        Args: {
          _bend: string
          _bstart: string
          _close: string
          _open: string
          _professional_id: string
        }
        Returns: undefined
      }
      set_professional_overtime: {
        Args: { _professional_id: string; _value: boolean }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "client"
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
      app_role: ["admin", "client"],
    },
  },
} as const
