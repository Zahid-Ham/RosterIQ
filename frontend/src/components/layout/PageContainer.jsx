export function PageContainer({ title, description, actions = null, children }) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 lg:px-6">
      <div className="mb-5 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-content">{title}</h1>
          {description && (
            <p className="mt-0.5 text-sm text-content-secondary">{description}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
