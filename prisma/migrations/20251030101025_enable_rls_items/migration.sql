-- manually adding RLS to the items table
ALTER TABLE public."items" ENABLE ROW LEVEL SECURITY;

CREATE POLICY items_tenant_isolation
  ON public."items"
  USING ("tenantId" = current_setting('app.tenant_id'))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id'));