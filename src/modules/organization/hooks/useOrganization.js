import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { fetchAllPages, getErrorMessage } from '@/shared/api/apiUtils';
import { companyNameOf, departmentNameOf, isActive } from '@/shared/utils/entity';
import { companiesApi, departmentsApi } from '../api/organizationApi';

export const orgKeys = {
  companies: (variant = 'all', keyword = '') => ['companies', variant, keyword],
  company: (id) => ['companies', 'detail', String(id)],
  departments: (variant = 'all', keyword = '') => ['departments', variant, keyword],
  department: (id) => ['departments', 'detail', String(id)],
  companyDepartments: (companyId) => ['departments', 'company', String(companyId)],
};

/**
 * Companies (all pages).
 * variant 'all' → GET /companies (3.2), 'active' → GET /companies/active (3.3);
 * keyword → GET /companies/search (3.5).
 */
export function useCompanies({ variant = 'all', keyword = '' } = {}) {
  return useQuery({
    queryKey: orgKeys.companies(variant, keyword),
    queryFn: () => {
      if (keyword) return fetchAllPages((p) => companiesApi.search(keyword, p));
      return fetchAllPages(variant === 'active' ? companiesApi.active : companiesApi.list);
    },
    staleTime: 60_000,
  });
}

/** GET /companies/{id} (3.4) — fresh record for edit forms */
export const useCompany = (id) =>
  useQuery({ queryKey: orgKeys.company(id), queryFn: () => companiesApi.get(id), enabled: !!id });

/**
 * Departments (all pages).
 * companyId → GET /companies/{id}/departments (4.5); 'active' → GET /departments/active (4.3);
 * keyword → GET /departments/search (4.6); otherwise GET /departments (4.2).
 */
export function useDepartments({ companyId, variant = 'all', keyword = '' } = {}) {
  return useQuery({
    queryKey: companyId && !keyword ? orgKeys.companyDepartments(companyId) : orgKeys.departments(variant, keyword),
    queryFn: () => {
      if (keyword) return fetchAllPages((p) => departmentsApi.search(keyword, p));
      if (companyId) return fetchAllPages((p) => companiesApi.departments(companyId, p));
      return fetchAllPages(variant === 'active' ? departmentsApi.active : departmentsApi.list);
    },
    staleTime: 60_000,
  });
}

/** GET /departments/{id} (4.4) */
export const useDepartment = (id) =>
  useQuery({ queryKey: orgKeys.department(id), queryFn: () => departmentsApi.get(id), enabled: !!id });

/**
 * Select options.
 * activeOnly: forms that ASSIGN (approve employee, new department) only offer active companies/departments.
 * Filter bars use all, so historical records stay filterable.
 */
export function useCompanyOptions({ activeOnly = false } = {}) {
  const q = useCompanies({ variant: activeOnly ? 'active' : 'all' });
  return {
    ...q,
    options: (q.data ?? [])
      .filter((c) => !activeOnly || isActive(c))
      .map((c) => ({ value: String(c.id), label: companyNameOf(c) || c.companyCode })),
  };
}

export function useDepartmentOptions(companyId, { activeOnly = false } = {}) {
  const q = useDepartments({ companyId: companyId || undefined, variant: activeOnly && !companyId ? 'active' : 'all' });
  return {
    ...q,
    options: (q.data ?? [])
      .filter((d) => !activeOnly || isActive(d))
      .map((d) => ({ value: String(d.id), label: departmentNameOf(d) })),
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
