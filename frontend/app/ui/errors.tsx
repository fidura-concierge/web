import { ButtonLink } from "./Button";
import { PageContainer } from "./content";

export function NotFound() {
  return (
    <PageContainer className="text-center">
      <h1 className="mt-8 text-h1 font-bold">Page not found</h1>
      <p className="mt-2 text-muted">The page you're looking for doesn't exist or has moved.</p>
      <ButtonLink to="/" className="mt-6">
        Back to home
      </ButtonLink>
    </PageContainer>
  );
}

export function SomethingWentWrong({ detail }: { detail?: string }) {
  return (
    <PageContainer className="text-center">
      <h1 className="mt-8 text-h1 font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted">Please try again in a moment.</p>
      {detail && <p className="mt-4 text-help break-words text-muted">{detail}</p>}
      <ButtonLink to="/" className="mt-6">
        Back to home
      </ButtonLink>
    </PageContainer>
  );
}
