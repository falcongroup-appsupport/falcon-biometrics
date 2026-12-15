import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { asList, getErrorMessage } from '@/shared/api/apiUtils';
import { companiesApi, departmentsApi } from '../api/organizationApi';
import { companyNameOf, departmentNameOf } from '@/shared/utils/entity';

export const orgKeys = {
  companies: (variant = 'all', keyword = '') => ['companies', variant, keyword],
  departments: (variant = 'all', keyword = '') => ['departments', variant, keyword],
  companyDepartments: (companyId) => ['departments', 'company', String(companyId)],
};

/** Companies list. variant: 'all' | 'active'; keyword switches to the search endpoint */
export function useCompanies({ variant = 'all', keyword = '' } = {}) {
  return useQuery({
    queryKey: orgKeys.companies(variant, keyword),
    queryFn: () =>
      keyword ? companiesApi.search(keyword) : variant === 'active' ? companiesApi.active() : companiesApi.list(),
    select: asList,
    staleTime: 60_000,
  });
}

/** Departments; when companyId is set uses /companies/{id}/departments */
export function useDepartments({ companyId, variant = 'all', keyword = '' } = {}) {
  return useQuery({
    queryKey: companyId && !keyword ? orgKeys.companyDepartments(companyId) : orgKeys.departments(variant, keyword),
    queryFn: () => {
      if (keyword) return departmentsApi.search(keyword);
      if (companyId) return companiesApi.departments(companyId);
      return variant === 'active' ? departmentsApi.active() : departmentsApi.list();
    },
    select: asList,
    staleTime: 60_000,
  });
}

/** Select options for filter bars and forms */
export function useCompanyOptions() {
  const q = useCompanies();
  return {
    ...q,
    options: (q.data ?? []).map((c) => ({ value: String(c.id), label: companyNameOf(c) || c.companyCode })),
  };
}

export function useDepartmentOptions(companyId) {
  const q = useDepartments({ companyId: companyId || undefined });
  return {
    ...q,
    options: (q.data ?? []).map((d) => ({ value: String(d.id), label: departmentNameOf(d) })),
  };
}

const useOrgMutation = (mutationFn, successMessage) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] });
      qc.invalidateQueries({ queryKey: ['departments'] });
      if (successMessage) toast.success(successMessage);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
};

export const useSaveCompany = () =>
  useOrgMutation(({ id, ...payload }) => (id ? companiesApi.update(id, payload) : companiesApi.create(payload)), 'Company saved');

export const useCompanyStatus = () =>
  useOrgMutation(({ id, active }) => companiesApi.setStatus(id, active), 'Company status updated');

export const useSaveDepartment = () =>
  useOrgMutation(
    ({ id, ...payload }) => (id ? departmentsApi.update(id, payload) : departmentsApi.create(payload)),
    'Department saved',
  );

export const useDepartmentStatus = () =>
  useOrgMutation(({ id, active }) => departmentsApi.setStatus(id, active), 'Department status updated');
