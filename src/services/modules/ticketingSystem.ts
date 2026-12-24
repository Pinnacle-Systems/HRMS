import { apiService } from "../api/api.config";
import { API_ENDPOINTS } from "../api/endpoints";

export interface GetTicketsParams {
  status?: string;
  module_name?: string;
  priority?: string;
  search?: string;
  page?: number;              
  size?: number;
  sort?: string;              
  limit?: number;
  date_from?: string;
  date_to?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface GetSupportTicketsParams extends GetTicketsParams {
  assigned_to?: string;       
  company_id?: string;        
}

export type TicketCategory = "Bug" | "New";
export type TicketPriority = "Low" | "Medium" | "High" | "Urgent";
export type TicketStatus = "Open" | "In Progress" | "Resolved" | "Completed" | "Closed";

export interface RaiseTicketPayload {
  module_name: string;
  issue_place: string;
  category: TicketCategory;
  subject: string;
  description: string;
  priority: TicketPriority;
}

export interface ReplyPayload {
  message: string;
}

export interface AssignTicketPayload {
  assigned_to: string;
  assigned_to_name: string;
  note?: string;
}

export interface UpdateStatusPayload {
  status: TicketStatus | string;
  note?: string;
}

export interface CompleteTicketPayload {
  note?: string;
}

export interface ModuleOption { id: string; name: string; }
export interface FormOption { id: string; name: string; }


class TicketService {

  async getMyTickets(params?: GetTicketsParams): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.BASE, { params }) as any;
  }

  async getTicketById(id: string): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.GET_BY_ID(id)) as any;
  }

  async raiseTicket(payload: RaiseTicketPayload): Promise<any> {
    return apiService.post(API_ENDPOINTS.TICKETS.BASE, payload) as any;
  }

  async replyToTicket(id: string, payload: ReplyPayload): Promise<any> {
    return apiService.post(API_ENDPOINTS.TICKETS.REPLY(id), payload) as any;
  }

  async uploadTicketAttachment(id: string, file: File): Promise<any> {
    const formData = new FormData();
    formData.append("file", file);
    return apiService.post(API_ENDPOINTS.TICKETS.UPLOAD_ATTACHMENT(id), formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }) as any;
  }

  async getModules(params?: Record<string, any>): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.GET_MODULE, { params }) as any;
  }

  async getModuleForms(id: string): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.GET_FORMS(id)) as any;
  }

  async getFormsById(id: string): Promise<any> {
    return this.getModuleForms(id);
  }

  /* ---------- Support (Support Desk) ---------- */

  async getSupportTickets(params?: GetSupportTicketsParams): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.SUPPORT.GET_ALL, { params }) as any;
  }

  async getSupportTicketById(id: string): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.SUPPORT.GET_BY_ID(id)) as any;
  }

  async getTicketHistory(id: string): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.SUPPORT.HISTORY(id)) as any;
  }

  async getSupportCompanies(): Promise<any> {
    return apiService.get(API_ENDPOINTS.TICKETS.SUPPORT.COMPANIES) as any;
  }

  async assignTicket(id: string, payload: AssignTicketPayload): Promise<any> {
    return apiService.post(API_ENDPOINTS.TICKETS.SUPPORT.ASSIGN(id), payload) as any;
  }

  async updateTicketStatus(id: string, status: string, body?: { note?: string }): Promise<any> {
    const payload: UpdateStatusPayload = { status, note: body?.note };
    return apiService.put(API_ENDPOINTS.TICKETS.SUPPORT.UPDATE_STATUS(id), payload) as any;
  }

  async markTicketCompleted(id: string, body?: CompleteTicketPayload): Promise<any> {
    return apiService.post(
      API_ENDPOINTS.TICKETS.SUPPORT.MARK_COMPLETED(id),
      body ?? {}
    ) as any;
  }

  async supportReply(id: string, payload: ReplyPayload): Promise<any> {
    return apiService.post(API_ENDPOINTS.TICKETS.SUPPORT.REPLY(id), payload) as any;
  }
}

export const ticketService = new TicketService();