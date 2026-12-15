import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { asList, getErrorMessage, paginate, toPage } from '@/shared/api/apiUtils';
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

/**
 * The employee endpoints each take a single filter. Precedence:
 * keyword → status → department → company → all.
 * If a response is unpaged, remaining filters + paging are applied client-side.
 */
export function useEmployeeList({ keyword = '', status = 'ALL', companyId = '', departmentId = '', page = 0 }) {
  const filters = { keyword, status, companyId, departmentId, page };
  const pageParams = { page, size: PAGE_SIZE };

  return useQuery({
    queryKey: employeeKeys.list(filters),
    queryFn: () => {
      if (keyword) return employeesApi.search(keyword, pageParams);
      if (status !== 'ALL') return employeesApi.byStatus(status, pageParams);
      if (departmentId) return employeesApi.byDepartment(departmentId, pageParams);
      if (companyId) return employeesApi.byCompany(companyId, pageParams);
      return employeesApi.list(pageParams);
    },
    select: (data) => {
      const result = toPage(data, pageParams);
      if (result.serverPaged) return result;
      const filtered = result.items.filter(
        (e) =>
          (status === 'ALL' || e.registrationStatus === status) &&
          (!companyId || String(companyIdOf(e)) === String(companyId)) &&
          (!departmentId || String(departmentIdOf(e)) === String(departmentId)),
      );
      return { ...paginate(filtered, page, PAGE_SIZE), serverPaged: false };
    },
    placeholderData: keepPreviousData,
  });
}

export const usePendingEmployees = () =>
  useQuery({ queryKey: employeeKeys.pending, queryFn: employeesApi.pending, select: asList, refetchInterval: 60_000 });

export const useApprovedEmployees = () =>
  useQuery({ queryKey: employeeKeys.approved, queryFn: employeesApi.approved, select: asList, staleTime: 60_000 });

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
