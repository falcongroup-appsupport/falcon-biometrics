import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { UUID_RE, asListOrOne, fetchAllPages, getErrorMessage, paginate, toPage } from '@/shared/api/apiUtils';
import { PAGE_SIZE } from '@/shared/utils/enums';
import { companyIdOf, departmentIdOf } from '@/shared/utils/entity';
import { biometricsApi, employeesApi } from '../api/employeesApi';

export const employeeKeys = {
  all: ['employees'],
  list: (filters) => ['employees', 'list', filters],
  pending: ['employees', 'pending'],
  approved: ['employees', 'approved'],
  detail: (id) => ['employees', 'detail', String(id)],
  approval: (id) => ['employees', 'approval', String(id)],
  biometrics: (id) => ['biometrics', String(id)],
};

const EMPLOYEE_CODE_RE = /^[A-Z]{2,}-[A-Z]{2,}-\d+$/i;
const notFoundToEmpty = (err) => {
  if (err?.response?.status === 404) return [];
  throw err;
};

/**
 * Employee list with search, status tab, company and department filters.
 *
 * - Registration ID (UUID) → GET /employees/registration/{id}   (5.11)
 * - Exact employee code    → GET /employees/code/{code}          (5.3), falls back to search
 * - Keyword                → GET /employees/search               (5.9 / 5.10)
 * - Status / dept / company → their own endpoints                (5.6 / 5.8 / 5.7)
 *
 * The backend takes one filter per endpoint. With a single filter the backend pages;
 * with several, the primary endpoint is loaded fully and the rest are applied here.
 */
export function useEmployeeList({ keyword = '', status = 'ALL', companyId = '', departmentId = '', page = 0 }) {
  const filters = { keyword, status, companyId, departmentId, page };
  const activeCount = [keyword, status !== 'ALL', companyId, departmentId].filter(Boolean).length;

  return useQuery({
    queryKey: employeeKeys.list(filters),
    queryFn: async () => {
      // Exact lookups return one employee
      if (keyword && UUID_RE.test(keyword)) {
        return { mode: 'all', items: await employeesApi.byRegistration(keyword).then(asListOrOne, notFoundToEmpty) };
      }
      if (keyword && EMPLOYEE_CODE_RE.test(keyword)) {
        const exact = await employeesApi.byCode(keyword.toUpperCase()).then(asListOrOne, notFoundToEmpty);
        if (exact.length) return { mode: 'all', items: exact };
      }

      const primary = (params) => {
        if (keyword) return employeesApi.search(keyword, params);
        if (status !== 'ALL') return employeesApi.byStatus(status, params);
        if (departmentId) return employeesApi.byDepartment(departmentId, params);
        if (companyId) return employeesApi.byCompany(companyId, params);
        return employeesApi.list(params);
      };

      if (activeCount <= 1) return { mode: 'page', data: await primary({ page, size: PAGE_SIZE }) };
      return { mode: 'all', items: await fetchAllPages(primary) };
    },
    select: (res) => {
      if (res.mode === 'page') {
        const result = toPage(res.data, { page, size: PAGE_SIZE });
        return result.serverPaged ? result : paginate(result.items, page, PAGE_SIZE);
      }
      const filtered = res.items.filter(
        (e) =>
          (status === 'ALL' || e.registrationStatus === status) &&
          (!companyId || String(companyIdOf(e)) === String(companyId)) &&
          (!departmentId || String(departmentIdOf(e)) === String(departmentId)),
      );
      return paginate(filtered, page, PAGE_SIZE);
    },
    placeholderData: keepPreviousData,
  });
}

/** Every pending employee (all pages) — approvals queue + sidebar badge */
export const usePendingEmployees = () =>
  useQuery({
    queryKey: employeeKeys.pending,
    queryFn: () => fetchAllPages(employeesApi.pending),
    refetchInterval: 60_000,
  });

/** Every approved employee (all pages) — employee pickers */
export const useApprovedEmployees = () =>
  useQuery({
    queryKey: employeeKeys.approved,
    queryFn: () => fetchAllPages(employeesApi.approved),
    staleTime: 60_000,
  });

export const useEmployee = (id) =>
  useQuery({ queryKey: employeeKeys.detail(id), queryFn: () => employeesApi.get(id), enabled: !!id });

export const useApprovalDetails = (id, enabled = true) =>
  useQuery({
    queryKey: employeeKeys.approval(id),
    queryFn: () => employeesApi.approvalDetails(id),
    enabled: !!id && enabled,
    retry: false,
  });

export const useBiometricStatus = (id) =>
  useQuery({ queryKey: employeeKeys.biometrics(id), queryFn: () => biometricsApi.status(id), enabled: !!id, retry: false });

const useEmployeeMutation = (mutationFn, message) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: employeeKeys.all });
      qc.invalidateQueries({ queryKey: ['biometrics'] });
      toast.success(message);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
};

export const useApproveEmployee = () =>
  useEmployeeMutation(({ id, payload }) => employeesApi.approve(id, payload), 'Employee approved');

export const useRejectEmployee = () =>
  useEmployeeMutation(({ id, reason }) => employeesApi.reject(id, reason), 'Employee rejected');

export const useResetBiometrics = () =>
  useEmployeeMutation(({ id, reason }) => biometricsApi.reset(id, reason), 'Biometric templates reset');
