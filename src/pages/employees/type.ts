export interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

export interface Employee {
  id: string;
  //   userId: string; // Internal system ID
  employeeId: string;
  name: string;
  emailAddress: string;
  joiningDate: string;
  mobileNumber: string;
  departmentId: string;
  department?: any;
  designationId: string;
  branch: string;
  branchId: string;
  designation?: any;
  employeeStatus?: any;
  employeeStatusId?: string;
  isActive?: boolean;
  deactivatedAt?: string;
  hasAttendanceRecords?: boolean;
  hasAttendanceRecord?: boolean;
  hasAttendance?: boolean;
  attendanceRecordCount?: number;
  attendanceRecordsCount?: number;
  attendanceCount?: number;
  attendanceRecords?: unknown[];
  relievedDate: string;
  proposedRelievedDate?: string;
  systemGeneratedRelievedDate?: string;
  resignationType?: string;
  eligibleForRehire?: boolean;
  referredDate?: string;
  //   status: "PENDING" | "ACTIVE" | "INACTIVE" | "ONBOARDING";
  //   isWelcomeEmailSent: boolean;
  //   welcomeEmailSentAt?: string;
  createdAt?: string;
  gradeId: string;
  empTypeId: string;
  managerId: string;
  bandId: string;
  confirmationDate: string;
  probationPeriod: string;

  noticePeriod: string;
  // attendanceSchemaId: string,
  vehicleTypeId: string;
  hostel: string;
  currentCompanyExperience: string;

  referredBy: string;
  bonusPolicyId: string;
  otPolicyId: string;
  otAmount: string;
  vehicleFacility: string;

  migrant: string;
  exService: string;
  monthly: string;
  adminRemarks: string;
  idCardNo: string;
  midNo: string;
  oldIdNo: string;
  employeeGroupId: string;
  template: any;
  employeeGroup: any;
  templateId: string;
  annualCtc: number;
  monthlyCtc: number;
  subDepartment: any,
  subDepartmentId: any,   
}
export interface Department {
  id: string;
  departmentName: string;
  departmentCode: string;
  branchId?: string;
  branchName?: string;
  subDepartments: SubDepartment[];
  subDepartmentCount: number;
}

export interface SubDepartment {
  id: string;
  departmentId: string;
  departmentName: string;
  subDepartmentName: string;
  subDepartmentCode: string;
  createdAt: string;
  updatedAt: string;
  active: boolean;
}

export interface Designation {
  id: string;
  name: string;
  code: string;
}

export interface Branches {
  id: string;
  branchName: string;
  branchCode: string;
}

// export const employeeStatusColors = {
//   PENDING: "warning",
//   ACTIVE: "success",
//   INACTIVE: "error",
//   ONBOARDING: "info",
// } as const;

// export const employeeStatusLabels = {
//   PENDING: "Pending",
//   ACTIVE: "Active",
//   INACTIVE: "Inactive",
//   ONBOARDING: "Onboarding",
// } as const;

export interface EmployeeDetails {
  id: string;
  employeeId: string;
  name: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  emailAddress: string;
  mobileNumber: string;
  joiningDate: string;
  hostel: boolean;
  addresses: Address[];
  emergencyContacts: EmergencyContact[];
  qualifications: Qualification[];
  previousEmployments: PreviousEmployment[];
  pfAccounts: PfAccount[];
  nominations: Nomination[];
  familyMembers: FamilyMember[];
  trainingDetails: TrainingDetail[];
  attachments: Attachment[];
  createdAt: string;
  updatedAt: string;
  physicallyChallenged: boolean;
  internationalEmployee: boolean;
  pfEligible: boolean;
  excessEpfEligible: boolean;
  excessEpsEligible: boolean;
  existingEpsMember: boolean;
  esiEligible: boolean;
  lwfCovered: boolean;
  loginUserName: string;
  photoUrl: string;
}

export interface Address {
  id: string;
  addressType: string;
  street: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  primary: boolean;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  mobileNumber: string;
  alternateNumber?: string;
  relationshipId?: string;
}

export interface Qualification {
  id: string;
  qualificationTypeId?: string;
  qualificationAreaId?: string;
  institution: string;
  yearOfPassing: number;
  percentage: number;
  qualificationType: string;
  qualificationArea: string;
  boardUniversity: string;
  grade: string;
}

export interface PreviousEmployment {
  id: string;
  companyName: string;
  designation: string;
  fromDate: string;
  toDate: string;
  experience: number;
}

export interface PfAccount {
  id: string;
  pfNumber: string;
  uan: string;
  pfScheme: string;
  pfSchemeId: string;
  fromDate: string;
  toDate: string;
  remarks: string;
  current: boolean;
}

export interface Nomination {
  id: string;
  name: string;
  relationship: string;
  percentage: number;
  isNominee: boolean;
}

export interface FamilyMember {
  id: string;
  name: string;
  relationship: string;
  relationshipId: string;
  dateOfBirth: string;
  dependent: boolean;
}

export interface TrainingDetail {
  id: string;
  trainingName: string;
  institution: string;
  fromDate: string;
  toDate: string;
  certificate: string;
}

interface Attachment {
  id: string;
  documentType: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
}

export const toTitleCase = (value: string) => {
  return String(value || "")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};
