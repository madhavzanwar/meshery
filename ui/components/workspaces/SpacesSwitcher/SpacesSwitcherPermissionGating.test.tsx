import React, { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockIsInOperatorMode = vi.fn();
const mockUseHasPermission = vi.fn();
const mockUseGetUserDesignsQuery = vi.fn();
const mockUseFetchViewsQuery = vi.fn();
const mockUseGetDesignsOfWorkspaceQuery = vi.fn();
const mockUseGetViewsOfWorkspaceQuery = vi.fn();
const mockSetMultiSelectedContentSpy = vi.fn();
const mockWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
const mockError = vi.spyOn(console, 'error').mockImplementation(() => {});

vi.mock('@meshery/schemas/permissions', () => ({
  Keys: {
    KanvasViewViews: { id: 'kanvas-view-views' },
    CatalogManagementImportDesign: { id: 'import-design' },
    WorkspaceManagementAssignDesignsToWorkspaces: { id: 'assign-designs' },
    WorkspaceManagementCreateWorkspace: { id: 'create-workspace' },
    KanvasAssignViewsToWorkspace: { id: 'assign-views' },
  },
}));

vi.mock('@/utils/utils', () => ({
  isInOperatorMode: () => mockIsInOperatorMode(),
  JsonParse: (s: string) => JSON.parse(s),
}));

vi.mock('@/utils/Enum', () => ({
  APP_MODE: { DESIGN: 'design', OPERATOR: 'operator' },
  RESOURCE_TYPE: { DESIGN: 'design', VIEW: 'view', CATALOG: 'catalog' },
  VISIBILITY: { PUBLIC: 'public', PRIVATE: 'private' },
}));

vi.mock('@/rtk-query/design', () => ({
  useGetUserDesignsQuery: (...args: unknown[]) => mockUseGetUserDesignsQuery(...args),
  useDeletePatternFileMutation: () => [vi.fn()],
}));

vi.mock('@/rtk-query/view', () => ({
  useFetchViewsQuery: (...args: unknown[]) => mockUseFetchViewsQuery(...args),
  useDeleteViewMutation: () => [vi.fn()],
}));

vi.mock('@/rtk-query/workspace', () => ({
  useGetDesignsOfWorkspaceQuery: (...args: unknown[]) => mockUseGetDesignsOfWorkspaceQuery(...args),
  useGetViewsOfWorkspaceQuery: (...args: unknown[]) => mockUseGetViewsOfWorkspaceQuery(...args),
  useGetWorkspacesQuery: () => ({ data: { workspaces: [] } }),
  useAssignDesignToWorkspaceMutation: () => [vi.fn()],
  useAssignViewToWorkspaceMutation: () => [vi.fn()],
}));

vi.mock('@/utils/hooks/useNotification', () => ({
  useNotification: () => ({ notify: vi.fn() }),
}));

vi.mock('next/router', () => ({
  useRouter: () => ({ push: vi.fn(), query: {} }),
}));

vi.mock('react-redux', () => ({
  useSelector: (selector: (s: any) => any) => selector({ ui: { organization: { id: 'org-1' } } }),
}));

vi.mock('@/store/slices/mesheryUi', () => ({
  updateProgress: vi.fn(),
}));

vi.mock('@/utils/fileDownloader', () => ({
  default: vi.fn(),
  downloadFileFromContent: vi.fn(),
}));

vi.mock('lib/event-types', () => ({
  EVENT_TYPES: { SUCCESS: 'SUCCESS', ERROR: 'ERROR', INFO: 'INFO' },
}));

vi.mock('css/icons.styles', () => ({ iconMedium: {} }));

vi.mock('../../designs/export/ExportDesignModal', () => ({
  default: () => null,
}));

vi.mock('@/utils/context/WorkspaceModalContextProvider', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  return {
    WorkspaceModalContext: ReactActual.createContext({
      multiSelectedContent: [] as any[],
      setMultiSelectedContent: vi.fn(),
    }),
  };
});

vi.mock('@sistent/sistent', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  return {
    Box: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    FormControl: ({ children }: any) => <div>{children}</div>,
    Grid2: ({ children }: any) => <div>{children}</div>,
    InputLabel: ({ children }: any) => <label>{children}</label>,
    MenuItem: ({ value, children }: any) => <option value={value}>{children}</option>,
    Select: ({ value, label, onChange, children }: any) => {
      const optionValues = ReactActual.Children.toArray(children)
        .filter((child): child is React.ReactElement<any> => ReactActual.isValidElement(child))
        .map((child) => child.props?.value);
      if (value !== undefined && !optionValues.includes(value)) {
        console.warn(
          `MUI: You have provided an out-of-range value \`${value}\` for the select component.`,
        );
      }
      return (
        <select
          aria-label={label || 'Select'}
          data-testid="type-select"
          value={value}
          onChange={onChange}
        >
          {children}
        </select>
      );
    },
    StyledSearchBar: ({ placeholder, value, onChange, endAdornment }: any) => (
      <div>
        <input
          data-testid="search-bar"
          placeholder={placeholder}
          value={value}
          onChange={onChange}
        />
        <div data-testid="search-end-adornment">{endAdornment}</div>
      </div>
    ),
    PromptComponent: ReactActual.forwardRef(() => null),
    WorkspaceContentMoveModal: ({ type }: any) => (
      <div data-testid="workspace-move-modal" data-type={type} />
    ),
    DesignIcon: () => <svg data-testid="design-icon" />,
    ViewIcon: () => <svg data-testid="view-icon" />,
    PROMPT_VARIANTS: { DANGER: 'danger' },
    useTheme: () => ({
      palette: {
        text: { default: '#000' },
        icon: { brand: '#00f' },
      },
    }),
    useHasPermission: (key: unknown) => mockUseHasPermission(key),
  };
});

vi.mock('./MainDesignsContent', () => ({
  default: ({ page, setPage }: { page: number; setPage: (p: number) => void }) => (
    <div data-testid="main-designs-content" data-page={String(page)}>
      <button type="button" data-testid="designs-next-page" onClick={() => setPage(page + 1)}>
        Next Designs Page
      </button>
    </div>
  ),
}));

vi.mock('./MainViewsContent', () => ({
  default: ({ page, setPage }: { page: number; setPage: (p: number) => void }) => (
    <div data-testid="main-views-content" data-page={String(page)}>
      <button type="button" data-testid="views-next-page" onClick={() => setPage(page + 1)}>
        Next Views Page
      </button>
    </div>
  ),
}));

vi.mock('./components', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  const { WorkspaceModalContext } = await import('@/utils/context/WorkspaceModalContextProvider');
  return {
    ImportButton: () => <button data-testid="import-button">Import</button>,
    SortBySelect: () => <div data-testid="sort-by-select" />,
    UserSearchAutoComplete: () => <div data-testid="author-search" />,
    VisibilitySelect: () => <div data-testid="visibility-select" />,
    TableListHeader: () => <div data-testid="table-list-header" />,
    MultiContentSelectToolbar: ({ type }: { type: string }) => {
      const { multiSelectedContent } = ReactActual.useContext(WorkspaceModalContext);
      if (!multiSelectedContent.length) return null;
      return (
        <div data-testid="multi-select-toolbar" data-type={type}>
          {multiSelectedContent.length} {type} selected
        </div>
      );
    },
  };
});

import RecentContent from './RecentContent';
import SharedContent from './SharedContent';
import WorkspaceContent from './WorkspaceContent';
import { WorkspaceModalContext } from '@/utils/context/WorkspaceModalContextProvider';

const StatefulWorkspaceWrapper = ({
  initialSelection = [],
  children,
}: {
  initialSelection?: any[];
  children: React.ReactNode;
}) => {
  const [multiSelectedContent, setMultiSelectedContentState] = useState<any[]>(initialSelection);
  const setMultiSelectedContent = (next: any[]) => {
    mockSetMultiSelectedContentSpy(next);
    setMultiSelectedContentState(next);
  };
  return (
    <WorkspaceModalContext.Provider value={{ multiSelectedContent, setMultiSelectedContent }}>
      {children}
    </WorkspaceModalContext.Provider>
  );
};

const workspaceProp = { id: 'ws-1', name: 'Workspace 1' };

const renderTarget = (name: 'RecentContent' | 'SharedContent' | 'WorkspaceContent') => {
  if (name === 'RecentContent') return <RecentContent />;
  if (name === 'SharedContent') return <SharedContent />;
  return (
    <StatefulWorkspaceWrapper>
      <WorkspaceContent workspace={workspaceProp} />
    </StatefulWorkspaceWrapper>
  );
};

const getQueriesFor = (name: 'RecentContent' | 'SharedContent' | 'WorkspaceContent') => {
  if (name === 'WorkspaceContent') {
    return {
      designsQuery: mockUseGetDesignsOfWorkspaceQuery,
      viewsQuery: mockUseGetViewsOfWorkspaceQuery,
    };
  }
  return {
    designsQuery: mockUseGetUserDesignsQuery,
    viewsQuery: mockUseFetchViewsQuery,
  };
};

beforeEach(() => {
  mockIsInOperatorMode.mockReset();
  mockUseHasPermission.mockReset();
  mockUseGetUserDesignsQuery.mockReset();
  mockUseFetchViewsQuery.mockReset();
  mockUseGetDesignsOfWorkspaceQuery.mockReset();
  mockUseGetViewsOfWorkspaceQuery.mockReset();
  mockSetMultiSelectedContentSpy.mockReset();
  mockWarn.mockClear();
  mockError.mockClear();

  const defaultDesignsReturn = {
    data: { patterns: [], designs: [], totalCount: 3, pageSize: 10, page: 0 },
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  };
  const defaultViewsReturn = {
    data: { views: [], totalCount: 2, pageSize: 10, page: 0 },
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  };

  mockUseGetUserDesignsQuery.mockReturnValue(defaultDesignsReturn);
  mockUseGetDesignsOfWorkspaceQuery.mockReturnValue(defaultDesignsReturn);
  mockUseFetchViewsQuery.mockReturnValue(defaultViewsReturn);
  mockUseGetViewsOfWorkspaceQuery.mockReturnValue(defaultViewsReturn);
});

describe.each(['RecentContent', 'SharedContent', 'WorkspaceContent'] as const)(
  '%s permission gating',
  (componentName) => {
    it('defaults to DESIGN and skips Views queries in Operator Mode without KanvasViewViews permission', () => {
      mockIsInOperatorMode.mockReturnValue(true);
      mockUseHasPermission.mockReturnValue(false);

      render(renderTarget(componentName));

      const select = screen.getByTestId('type-select') as HTMLSelectElement;
      expect(select.value).toBe('design');
      expect(within(select).queryByRole('option', { name: 'View' })).not.toBeInTheDocument();
      expect(screen.getByTestId('search-bar')).toHaveAttribute('placeholder', 'Search Designs');
      expect(screen.getByTestId('main-designs-content')).toBeInTheDocument();
      expect(screen.queryByTestId('main-views-content')).not.toBeInTheDocument();

      const { designsQuery, viewsQuery } = getQueriesFor(componentName);
      expect(designsQuery).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0 }), {
        skip: false,
      });
      expect(viewsQuery).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
      expect(mockWarn).not.toHaveBeenCalled();
      expect(mockError).not.toHaveBeenCalled();
    });

    it('defaults to VIEW and runs Views queries in Operator Mode with KanvasViewViews permission', () => {
      mockIsInOperatorMode.mockReturnValue(true);
      mockUseHasPermission.mockReturnValue(true);

      render(renderTarget(componentName));

      const select = screen.getByTestId('type-select') as HTMLSelectElement;
      expect(select.value).toBe('view');
      expect(within(select).getByRole('option', { name: 'View' })).toBeInTheDocument();
      expect(screen.getByTestId('search-bar')).toHaveAttribute('placeholder', 'Search Views');
      expect(screen.getByTestId('main-views-content')).toBeInTheDocument();
      expect(screen.queryByTestId('main-designs-content')).not.toBeInTheDocument();

      const { designsQuery, viewsQuery } = getQueriesFor(componentName);
      expect(designsQuery).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
      expect(viewsQuery).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0 }), {
        skip: false,
      });
      expect(mockWarn).not.toHaveBeenCalled();
    });

    it('defaults to DESIGN in Designer Mode both with and without KanvasViewViews permission', () => {
      mockIsInOperatorMode.mockReturnValue(false);
      mockUseHasPermission.mockReturnValue(false);

      const { rerender } = render(renderTarget(componentName));

      const select = screen.getByTestId('type-select') as HTMLSelectElement;
      expect(select.value).toBe('design');
      expect(within(select).queryByRole('option', { name: 'View' })).not.toBeInTheDocument();
      expect(screen.getByTestId('main-designs-content')).toBeInTheDocument();
      expect(screen.queryByTestId('main-views-content')).not.toBeInTheDocument();

      const { designsQuery, viewsQuery } = getQueriesFor(componentName);
      expect(designsQuery).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0 }), {
        skip: false,
      });
      expect(viewsQuery).toHaveBeenLastCalledWith(expect.anything(), { skip: true });

      mockUseHasPermission.mockReturnValue(true);
      rerender(renderTarget(componentName));
      expect((screen.getByTestId('type-select') as HTMLSelectElement).value).toBe('design');
      expect(within(select).getByRole('option', { name: 'View' })).toBeInTheDocument();
    });

    it('reconciles state to DESIGN, resets pages, and keeps DESIGN selected after mid-session permission revocation and restoration', () => {
      mockIsInOperatorMode.mockReturnValue(true);
      mockUseHasPermission.mockReturnValue(true);

      const { rerender } = render(renderTarget(componentName));
      const { designsQuery, viewsQuery } = getQueriesFor(componentName);

      expect((screen.getByTestId('type-select') as HTMLSelectElement).value).toBe('view');
      expect(screen.getByTestId('main-views-content')).toHaveAttribute('data-page', '0');

      // Advance viewsPage to nonzero before permission is revoked.
      fireEvent.click(screen.getByTestId('views-next-page'));
      expect(screen.getByTestId('main-views-content')).toHaveAttribute('data-page', '1');
      expect(viewsQuery).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }), {
        skip: false,
      });

      // Revoke KanvasViewViews mid-session.
      mockUseHasPermission.mockReturnValue(false);
      rerender(renderTarget(componentName));

      expect((screen.getByTestId('type-select') as HTMLSelectElement).value).toBe('design');
      expect(screen.queryByTestId('main-views-content')).not.toBeInTheDocument();
      expect(screen.getByTestId('main-designs-content')).toHaveAttribute('data-page', '0');
      expect(designsQuery).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0 }), {
        skip: false,
      });
      expect(viewsQuery).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
      expect(mockWarn).not.toHaveBeenCalled();

      // Advance designsPage to nonzero, then verify restoring permission keeps DESIGN selected
      // (proving state reconciliation ran rather than only render-time effectiveType clamping).
      fireEvent.click(screen.getByTestId('designs-next-page'));
      expect(screen.getByTestId('main-designs-content')).toHaveAttribute('data-page', '1');

      mockUseHasPermission.mockReturnValue(true);
      rerender(renderTarget(componentName));

      expect((screen.getByTestId('type-select') as HTMLSelectElement).value).toBe('design');
      expect(screen.getByTestId('main-designs-content')).toBeInTheDocument();
      expect(screen.queryByTestId('main-views-content')).not.toBeInTheDocument();

      // Switching back to View confirms viewsPage was also reset to 0 during revocation.
      fireEvent.change(screen.getByTestId('type-select'), { target: { value: 'view' } });
      expect(screen.getByTestId('main-views-content')).toHaveAttribute('data-page', '0');
      expect(viewsQuery).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0 }), {
        skip: false,
      });
    });
  },
);

describe('WorkspaceContent multiSelectedContent clearing', () => {
  it('clears multiSelectedContent on manual type changes in both directions', () => {
    mockIsInOperatorMode.mockReturnValue(true);
    mockUseHasPermission.mockReturnValue(true);

    render(
      <StatefulWorkspaceWrapper initialSelection={[{ id: 'v-1', name: 'View 1' }]}>
        <WorkspaceContent workspace={workspaceProp} />
      </StatefulWorkspaceWrapper>,
    );

    expect(screen.getByTestId('multi-select-toolbar')).toHaveTextContent('1 view selected');

    fireEvent.change(screen.getByTestId('type-select'), { target: { value: 'design' } });
    expect(mockSetMultiSelectedContentSpy).toHaveBeenCalledWith([]);
    expect(screen.queryByTestId('multi-select-toolbar')).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId('type-select'), { target: { value: 'view' } });
    expect(mockSetMultiSelectedContentSpy).toHaveBeenLastCalledWith([]);
  });

  it('clears multiSelectedContent when KanvasViewViews permission is revoked mid-session', () => {
    mockIsInOperatorMode.mockReturnValue(true);
    mockUseHasPermission.mockReturnValue(true);

    const { rerender } = render(
      <StatefulWorkspaceWrapper initialSelection={[{ id: 'v-1', name: 'View 1' }]}>
        <WorkspaceContent workspace={workspaceProp} />
      </StatefulWorkspaceWrapper>,
    );

    expect(screen.getByTestId('multi-select-toolbar')).toHaveTextContent('1 view selected');

    mockUseHasPermission.mockReturnValue(false);
    rerender(
      <StatefulWorkspaceWrapper initialSelection={[{ id: 'v-1', name: 'View 1' }]}>
        <WorkspaceContent workspace={workspaceProp} />
      </StatefulWorkspaceWrapper>,
    );

    expect(mockSetMultiSelectedContentSpy).toHaveBeenCalledWith([]);
    expect(screen.queryByTestId('multi-select-toolbar')).not.toBeInTheDocument();
  });
});
