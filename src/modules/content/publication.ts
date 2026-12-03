import type { CollectionBeforeOperationHook, CollectionBeforeValidateHook } from 'payload';

export const preparePagePublication: CollectionBeforeOperationHook = ({ args, operation }) => {
  if (!['create', 'update', 'updateByID'].includes(operation) || !('data' in args) || !args.data)
    return args;
  const data = args.data as Record<string, unknown>;
  const status: unknown = data._status ?? data.status;
  if (status === 'published' || status === 'draft')
    args.data = { ...data, _status: status, status };
  return args;
};

export const syncPagePublication: CollectionBeforeValidateHook = ({ data }) => {
  if (!data) return data;
  const status: unknown = data._status ?? data.status;
  return status === 'published' || status === 'draft' ? { ...data, status, _status: status } : data;
};
