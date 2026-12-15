// `policyService` used to be one 769-line class covering templates, policy
// CRUD, versions, assignments, evaluation, rule blocks, master data
// (domain/allowance/expense/deduction), simulations, reports and approval
// workflow. It's now composed from focused modules under ./policyServices/,
// each independently readable/testable, while keeping the exact same public
// method surface so every existing `policyService.xxx(...)` call site across
// the app keeps working unchanged.
import { templateService, type GetTemplateParams } from "./policy-services/templates";
import {
  policyCrudService,
  type PolicyPageParams,
  type PolicyPage,
  type CreatePolicyPayload,
  type UpdatePolicyPayload,
} from "./policy-services/policies";
import { policyVersionService } from "./policy-services/versions";
import { assignmentService } from "./policy-services/assignments";
import { evaluationService } from "./policy-services/evaluation";
import { ruleBlockService, type GetRuleBlockParams } from "./policy-services/ruleBlocks";
import {
  masterDataService,
  type GetDomainParams,
  type GetAllowanceParams,
  type GetDeductionParams,
  type GetExpenseParams,
} from "./policy-services/masters";
import { simulationService } from "./policy-services/simulations";
import { reportService } from "./policy-services/reports";
import { approvalWorkflowService } from "./policy-services/approvalWorkflow";

export type {
  GetTemplateParams,
  PolicyPageParams,
  PolicyPage,
  CreatePolicyPayload,
  UpdatePolicyPayload,
  GetRuleBlockParams,
  GetDomainParams,
  GetAllowanceParams,
  GetDeductionParams,
  GetExpenseParams,
};

export const policyService = {
  ...templateService,
  ...policyCrudService,
  ...policyVersionService,
  ...assignmentService,
  ...evaluationService,
  ...ruleBlockService,
  ...masterDataService,
  ...simulationService,
  ...reportService,
  ...approvalWorkflowService,
};
