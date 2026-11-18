import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mediaApi, templatesApi } from '@/api/endpoints';
import type { TemplateFilters, TemplateInput } from '@/types/api';

export const qk = {
  templates: ['templates'] as const,
  list: (f: TemplateFilters) => ['templates', 'list', f] as const,
  summary: ['templates', 'summary'] as const,
  media: ['media'] as const,
};

export const useTemplateList = (f: TemplateFilters) =>
  useQuery({ queryKey: qk.list(f), queryFn: () => templatesApi.list(f), placeholderData: keepPreviousData });

export const useTemplateSummary = () => useQuery({ queryKey: qk.summary, queryFn: templatesApi.summary });

export const useMediaList = () => useQuery({ queryKey: qk.media, queryFn: async () => (await mediaApi.list()).items });

/** Refetches every template query (list, summary) after a change. */
export function useInvalidateTemplates() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: qk.templates });
}

export function useSaveTemplate() {
  const invalidate = useInvalidateTemplates();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: TemplateInput }) =>
      id ? templatesApi.update(id, input) : templatesApi.create(input),
    onSuccess: invalidate,
  });
}
