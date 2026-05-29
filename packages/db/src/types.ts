export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "dispatcher" | "driver" | "admin";
export type TripStatus =
  | "draft"
  | "pending_assign"
  | "sent"
  | "accepted"
  | "on_way"
  | "arrived"
  | "picked_up"
  | "complete"
  | "declined"
  | "cancelled"
  | "no_show";
export type ServiceType = "transfer" | "hourly" | "wait_return";

export type Database = {
  public: {
    Tables: {
      trips: {
        Row: {
          id: string;
          short_id: string;
          status: TripStatus;
          client_id: string;
          driver_id: string | null;
          vehicle_id: string | null;
          created_by: string;
          scheduled_at: string;
          pickup_addr: string;
          drop_addr: string;
          service: ServiceType;
          pax: number;
          fare_quoted: number | null;
          fare_final: number | null;
          created_at: string;
          updated_at: string;
        };
      };
    };
  };
};
