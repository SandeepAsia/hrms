export type AppRole = 'employee' | 'manager' | 'hr' | 'admin';

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: AppRole;
  created_at: string;
};

export type LeaveRequest = {
  id: string;
  user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
};

export type ApprovalRequest = {
  id: string;
  requester_id: string;
  title: string;
  request_type: string;
  status: 'pending' | 'approved' | 'rejected';
  approver_id: string | null;
  comment: string | null;
  created_at: string;
};

export type Announcement = {
  id: string;
  topic: string;
  body: string;
  status: 'draft' | 'published' | 'archived';
  created_by: string;
  published_at: string | null;
  created_at: string;
};

export type AuditLog = {
  id: string;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type AttendanceRecord = {
  id: string;
  user_id: string;
  work_date: string;
  check_in: string | null;
  check_out: string | null;
  note: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Partial<Profile>; Update: Partial<Profile> };
      leave_requests: { Row: LeaveRequest; Insert: Partial<LeaveRequest>; Update: Partial<LeaveRequest> };
      approval_requests: { Row: ApprovalRequest; Insert: Partial<ApprovalRequest>; Update: Partial<ApprovalRequest> };
      announcements: { Row: Announcement; Insert: Partial<Announcement>; Update: Partial<Announcement> };
    };
  };
};
