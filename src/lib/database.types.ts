
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "applications": {
                  Row: {
                    "availability_confirmed": boolean,"created_at": string,"experience": string | null,"id": string,"introduction": string,"proposed_price": number,"provider_id": string,"request_id": string,"status": string,"status_reason": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "availability_confirmed": boolean,"created_at"?: string,"experience"?: string | null,"id"?: string,"introduction": string,"proposed_price": number,"provider_id": string,"request_id": string,"status"?: string,"status_reason"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "availability_confirmed"?: boolean,"created_at"?: string,"experience"?: string | null,"id"?: string,"introduction"?: string,"proposed_price"?: number,"provider_id"?: string,"request_id"?: string,"status"?: string,"status_reason"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "service_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"entity_id": string | null,"entity_type": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type": string,"id"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_codes": {
                  Row: {
                    "booking_id": string,"code_hash": string,"created_at": string,"expires_at": string,"failed_attempts": number,"id": string,"purpose": string,"revoked_at": string | null,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"code_hash": string,"created_at"?: string,"expires_at": string,"failed_attempts"?: number,"id"?: string,"purpose"?: string,"revoked_at"?: string | null,"used_at"?: string | null
                  }
                  Update: {
                    "booking_id"?: string,"code_hash"?: string,"created_at"?: string,"expires_at"?: string,"failed_attempts"?: number,"id"?: string,"purpose"?: string,"revoked_at"?: string | null,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_codes_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "agreed_price": number,"application_id": string,"cancellation_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"completed_at": string | null,"completion_requested_at": string | null,"created_at": string,"customer_id": string,"id": string,"is_demo": boolean,"payment_method": string,"provider_confirmed_at": string | null,"provider_id": string,"request_id": string,"started_at": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreed_price": number,"application_id": string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"completed_at"?: string | null,"completion_requested_at"?: string | null,"created_at"?: string,"customer_id": string,"id"?: string,"is_demo"?: boolean,"payment_method"?: string,"provider_confirmed_at"?: string | null,"provider_id": string,"request_id": string,"started_at"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "agreed_price"?: number,"application_id"?: string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"completed_at"?: string | null,"completion_requested_at"?: string | null,"created_at"?: string,"customer_id"?: string,"id"?: string,"is_demo"?: boolean,"payment_method"?: string,"provider_confirmed_at"?: string | null,"provider_id"?: string,"request_id"?: string,"started_at"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "service_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"credentials": {
                  Row: {
                    "category_id": string | null,"created_at": string,"credential_type": string,"expires_on": string | null,"file_path": string,"id": string,"issued_on": string | null,"issuer": string | null,"provider_id": string,"rejection_reason": string | null,"reviewed_at": string | null,"reviewer_id": string | null,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"credential_type": string,"expires_on"?: string | null,"file_path": string,"id"?: string,"issued_on"?: string | null,"issuer"?: string | null,"provider_id": string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"credential_type"?: string,"expires_on"?: string | null,"file_path"?: string,"id"?: string,"issued_on"?: string | null,"issuer"?: string | null,"provider_id"?: string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "credentials_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credentials_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credentials_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"localities": {
                  Row: {
                    "city": string,"lat": number,"lng": number,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string,"lat": number,"lng": number,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "city"?: string,"lat"?: number,"lng"?: number,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"email_attempts": number,"email_status": string,"id": string,"link": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"email_attempts"?: number,"email_status"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"email_attempts"?: number,"email_status"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "account_status": string,"account_type": string | null,"active_mode": string,"area": string | null,"avatar_path": string | null,"bio": string | null,"created_at": string,"full_name": string,"id": string,"is_demo": boolean,"onboarded": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_status"?: string,"account_type"?: string | null,"active_mode"?: string,"area"?: string | null,"avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"full_name"?: string,"id": string,"is_demo"?: boolean,"onboarded"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "account_status"?: string,"account_type"?: string | null,"active_mode"?: string,"area"?: string | null,"avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"full_name"?: string,"id"?: string,"is_demo"?: boolean,"onboarded"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_area_fkey"
      columns: ["area"]
isOneToOne: false
      referencedRelation: "localities"
      referencedColumns: ["name"]
    }
                  ]
                },"provider_locations": {
                  Row: {
                    "approx_lat": number,"approx_lng": number,"provider_id": string,"source": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approx_lat": number,"approx_lng": number,"provider_id": string,"source": string,"updated_at"?: string
                  }
                  Update: {
                    "approx_lat"?: number,"approx_lng"?: number,"provider_id"?: string,"source"?: string,"updated_at"?: string
                  }
                  Relationships: []
                },"provider_profiles": {
                  Row: {
                    "about": string | null,"available_days": (string)[],"available_from": string | null,"available_until": string | null,"created_at": string,"experience_years": number,"headline": string,"is_accepting_work": boolean,"service_radius_km": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"available_days"?: (string)[],"available_from"?: string | null,"available_until"?: string | null,"created_at"?: string,"experience_years"?: number,"headline": string,"is_accepting_work"?: boolean,"service_radius_km"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "about"?: string | null,"available_days"?: (string)[],"available_from"?: string | null,"available_until"?: string | null,"created_at"?: string,"experience_years"?: number,"headline"?: string,"is_accepting_work"?: boolean,"service_radius_km"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "provider_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"provider_services": {
                  Row: {
                    "category_id": string,"created_at": string,"description": string | null,"id": string,"provider_id": string,"rate_hint": number | null,"skills": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"provider_id": string,"rate_hint"?: number | null,"skills"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"provider_id"?: string,"rate_hint"?: number | null,"skills"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "provider_services_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "provider_services_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "provider_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "admin_notes": string | null,"booking_id": string | null,"created_at": string,"details": string,"id": string,"reason": string,"reported_user_id": string | null,"reporter_id": string,"request_id": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_notes"?: string | null,"booking_id"?: string | null,"created_at"?: string,"details": string,"id"?: string,"reason": string,"reported_user_id"?: string | null,"reporter_id": string,"request_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "admin_notes"?: string | null,"booking_id"?: string | null,"created_at"?: string,"details"?: string,"id"?: string,"reason"?: string,"reported_user_id"?: string | null,"reporter_id"?: string,"request_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "service_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "booking_id": string,"comment": string | null,"created_at": string,"id": string,"rating": number,"reviewee_id": string,"reviewer_id": string,"reviewer_role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"comment"?: string | null,"created_at"?: string,"id"?: string,"rating": number,"reviewee_id": string,"reviewer_id": string,"reviewer_role": string
                  }
                  Update: {
                    "booking_id"?: string,"comment"?: string | null,"created_at"?: string,"id"?: string,"rating"?: number,"reviewee_id"?: string,"reviewer_id"?: string,"reviewer_role"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewee_id_fkey"
      columns: ["reviewee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"service_categories": {
                  Row: {
                    "created_at": string,"credential_hint": string | null,"description": string | null,"icon": string | null,"id": string,"is_active": boolean,"name": string,"parent_id": string | null,"requires_credential": boolean,"requires_identity": boolean,"risk_level": string,"safety_note": string | null,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"credential_hint"?: string | null,"description"?: string | null,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"parent_id"?: string | null,"requires_credential"?: boolean,"requires_identity"?: boolean,"risk_level"?: string,"safety_note"?: string | null,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"credential_hint"?: string | null,"description"?: string | null,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"parent_id"?: string | null,"requires_credential"?: boolean,"requires_identity"?: boolean,"risk_level"?: string,"safety_note"?: string | null,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_categories_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"service_requests": {
                  Row: {
                    "area": string,"budget_amount": number,"budget_type": string,"cancellation_reason": string | null,"category_id": string,"created_at": string,"customer_id": string,"description": string,"duration_hours": number,"id": string,"instructions": string | null,"is_demo": boolean,"photo_paths": (string)[],"preferred_date": string,"published_at": string | null,"required_skills": (string)[],"start_time": string,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"budget_amount": number,"budget_type"?: string,"cancellation_reason"?: string | null,"category_id": string,"created_at"?: string,"customer_id": string,"description": string,"duration_hours": number,"id"?: string,"instructions"?: string | null,"is_demo"?: boolean,"photo_paths"?: (string)[],"preferred_date": string,"published_at"?: string | null,"required_skills"?: (string)[],"start_time": string,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "area"?: string,"budget_amount"?: number,"budget_type"?: string,"cancellation_reason"?: string | null,"category_id"?: string,"created_at"?: string,"customer_id"?: string,"description"?: string,"duration_hours"?: number,"id"?: string,"instructions"?: string | null,"is_demo"?: boolean,"photo_paths"?: (string)[],"preferred_date"?: string,"published_at"?: string | null,"required_skills"?: (string)[],"start_time"?: string,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_requests_area_fkey"
      columns: ["area"]
isOneToOne: false
      referencedRelation: "localities"
      referencedColumns: ["name"]
    },{
      foreignKeyName: "service_requests_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_requests_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"role": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_checks": {
                  Row: {
                    "auto_decided": boolean,"check_type": string,"document_last4": string | null,"document_path": string | null,"document_type": string | null,"expires_at": string | null,"id": string,"face_match_score": number | null,"legal_name": string | null,"liveness_passed": boolean | null,"method": string,"provider": string,"provider_reference": string | null,"rejection_reason": string | null,"reviewed_at": string | null,"reviewer_id": string | null,"selfie_path": string | null,"status": string,"submitted_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_decided"?: boolean,"check_type"?: string,"document_last4"?: string | null,"document_path"?: string | null,"document_type"?: string | null,"expires_at"?: string | null,"id"?: string,"face_match_score"?: number | null,"liveness_passed"?: boolean | null,"selfie_path"?: string | null,"legal_name"?: string | null,"method": string,"provider": string,"provider_reference"?: string | null,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"status"?: string,"submitted_at"?: string,"user_id": string
                  }
                  Update: {
                    "auto_decided"?: boolean,"check_type"?: string,"document_last4"?: string | null,"document_path"?: string | null,"document_type"?: string | null,"expires_at"?: string | null,"id"?: string,"face_match_score"?: number | null,"liveness_passed"?: boolean | null,"selfie_path"?: string | null,"legal_name"?: string | null,"method"?: string,"provider"?: string,"provider_reference"?: string | null,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"status"?: string,"submitted_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_checks_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verification_checks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "credential_summaries": {
                  Row: {
                    "category_id": string | null,"created_at": string,"credential_type": string,"expires_on": string | null,"id": string,"issuer": string | null,"provider_id": string,"reviewed_at": string | null,"status": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                           "category_id"?: string | null,"created_at"?: string | null,"credential_type"?: string | null,"expires_on"?: string | null,"id"?: string | null,"issuer"?: string | null,"provider_id"?: string | null,"reviewed_at"?: string | null,"status"?: never,"title"?: string | null
                         }
                        Update: {
                           "category_id"?: string | null,"created_at"?: string | null,"credential_type"?: string | null,"expires_on"?: string | null,"id"?: string | null,"issuer"?: string | null,"provider_id"?: string | null,"reviewed_at"?: string | null,"status"?: never,"title"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "credentials_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credentials_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "_audit":
{ Args: { "p_action": string,"p_details"?: Json,"p_entity_id": string,"p_entity_type": string }; Returns: undefined
                           },
"_lock_booking":
{ Args: { "p_booking": string }; Returns: {
              "agreed_price": number,
"application_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"completed_at": string | null,
"completion_requested_at": string | null,
"created_at": string,
"customer_id": string,
"id": string,
"is_demo": boolean,
"payment_method": string,
"provider_confirmed_at": string | null,
"provider_id": string,
"request_id": string,
"started_at": string | null,
"status": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"_notify":
{ Args: { "p_body": string,"p_link": string,"p_title": string,"p_type": string,"p_user": string }; Returns: undefined
                           },
"_require_active_user":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"_require_admin":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"admin_list_users":
{ Args: { "p_search"?: string }; Returns: {
              "account_status": string,"area": string,"created_at": string,"email": string,"email_confirmed": boolean,"full_name": string,"id": string,"is_admin": boolean,"is_demo": boolean,"is_provider": boolean
            }[]
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_resolve_booking":
{ Args: { "p_booking": string,"p_notes": string,"p_outcome": string }; Returns: undefined
                           },
"admin_review_credential":
{ Args: { "p_credential": string,"p_decision": string,"p_reason": string }; Returns: undefined
                           },
"admin_review_identity":
{ Args: { "p_check": string,"p_decision": string,"p_reason": string }; Returns: Json
                           },
"admin_set_account_status":
{ Args: { "p_reason": string,"p_status": string,"p_user": string }; Returns: undefined
                           },
"admin_update_report":
{ Args: { "p_notes": string,"p_report": string,"p_status": string }; Returns: undefined
                           },
"apply_to_request":
{ Args: { "p_availability_confirmed": boolean,"p_experience": string,"p_introduction": string,"p_proposed_price": number,"p_request": string }; Returns: string
                           },
"cancel_booking":
{ Args: { "p_booking": string,"p_reason": string }; Returns: undefined
                           },
"cancel_request":
{ Args: { "p_reason": string,"p_request": string }; Returns: undefined
                           },
"claim_pending_emails":
{ Args: { "p_limit"?: number }; Returns: {
              "body": string,"id": string,"link": string,"title": string,"type": string,"user_id": string
            }[]
                           },
"confirm_booking":
{ Args: { "p_booking": string }; Returns: undefined
                           },
"confirm_completion":
{ Args: { "p_booking": string }; Returns: undefined
                           },
"dispute_booking":
{ Args: { "p_booking": string,"p_details": string }; Returns: undefined
                           },
"get_booking_contact":
{ Args: { "p_booking": string }; Returns: Json
                           },
"get_trust_summary":
{ Args: { "p_user": string }; Returns: Json
                           },
"haversine_km":
{ Args: { "lat1": number,"lat2": number,"lng1": number,"lng2": number }; Returns: number
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_request_party":
{ Args: { "p_request": string }; Returns: boolean
                           },
"issue_start_code":
{ Args: { "p_booking": string }; Returns: Json
                           },
"owns_request":
{ Args: { "p_request": string }; Returns: boolean
                           },
"request_completion":
{ Args: { "p_booking": string }; Returns: undefined
                           },
"search_providers":
{ Args: { "p_area"?: string,"p_available_only"?: boolean,"p_category"?: string,"p_day"?: string,"p_lat"?: number,"p_lng"?: number,"p_max_km"?: number,"p_query"?: string,"p_sort"?: string }; Returns: {
              "approved_credentials": number,"area": string,"available_days": (string)[],"avatar_path": string,"avg_rating": number,"categories": (string)[],"completed_count": number,"distance_basis": string | null,"distance_km": number | null,"experience_years": number,"full_name": string,"headline": string,"identity_approved": boolean,"is_accepting_work": boolean,"is_demo": boolean,"review_count": number,"service_radius_km": number,"skills": (string)[],"user_id": string
            }[]
                           },
"select_application":
{ Args: { "p_application": string }; Returns: string
                           },
"start_booking":
{ Args: { "p_booking": string,"p_code": string }; Returns: Json
                           },
"my_account_type":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"set_account_type":
{ Args: { "p_type": string }; Returns: undefined
                           },
"submit_face_verification":
{ Args: { "p_document_last4": string,"p_document_type": string,"p_id_path": string,"p_legal_name": string,"p_liveness_passed": boolean,"p_selfie_path": string }; Returns: Json
                           },
"set_my_provider_location":
{ Args: { "p_lat": number,"p_lng": number,"p_source": string }; Returns: undefined
                           },
"clear_my_provider_location":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"provider_distance":
{ Args: { "p_provider": string,"p_lat"?: number,"p_lng"?: number,"p_area"?: string }; Returns: Json
                           },
"submit_identity_check":
{ Args: { "p_document_last4": string,"p_document_path": string,"p_document_type": string,"p_legal_name": string }; Returns: string
                           },
"submit_review":
{ Args: { "p_booking": string,"p_comment": string,"p_rating": number }; Returns: string
                           },
"withdraw_application":
{ Args: { "p_application": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
