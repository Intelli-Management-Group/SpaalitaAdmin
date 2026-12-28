import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Button from '../../src/components/Button/Button';
import ConfirmDialog from '../../src/components/ConfirmDialog/ConfirmDialog';
import EmptyState from '../../src/components/EmptyState/EmptyState';
import GlobalLoader from '../../src/components/Loader/GlobalLoader';
import PageTitle from '../../src/components/PageTitle/PageTitle';
import Pagination from '../../src/components/Pagination/Pagination';
import ProtectedRoute from '../../src/components/ProtectedRoute';
import SearchAndFilter from '../../src/components/SearchAndFilter/SearchAndFilter';
import StatusBadge from '../../src/components/StatusBadge/StatusBadge';
import Table from '../../src/components/Table/Table';
import { AuthProvider } from '../../src/context/AuthContext';

const click = (name) => userEvent.click(screen.getByRole('button', { name }));

describe('Button', () => {
  it('has safe defaults and handles clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('btn', 'btn-primary');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick} disabled>Go</Button>);
    await click('Go');
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('ConfirmDialog', () => {
  const setup = (props) => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    const view = render(<ConfirmDialog isOpen onClose={onClose} onConfirm={onConfirm} {...props} />);
    return { onClose, onConfirm, ...view };
  };

  it('renders nothing when closed', () => {
    expect(setup({ isOpen: false }).container).toBeEmptyDOMElement();
  });

  it('confirms then closes', async () => {
    const { onConfirm, onClose } = setup();
    await click('Confirm');
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it.each(['cancel button', 'overlay', 'close icon'])('closes without confirming via %s', async (way) => {
    const { onConfirm, onClose, container } = setup();
    const target = {
      'cancel button': () => screen.getByRole('button', { name: 'Cancel' }),
      overlay: () => container.querySelector('.confirm-overlay'),
      'close icon': () => container.querySelector('.confirm-close'),
    }[way]();
    await userEvent.click(target);
    expect(onClose).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('Pagination', () => {
  const setup = (props) => {
    const onPageChange = vi.fn();
    const view = render(<Pagination totalPages={5} currentPage={2} onPageChange={onPageChange} {...props} />);
    return { onPageChange, ...view };
  };
  const pages = (container) =>
    [...container.querySelector('.pagination__pages').children].map((el) => el.textContent);

  it.each([0, 1])('is hidden with %i pages', (totalPages) => {
    expect(setup({ totalPages }).container).toBeEmptyDOMElement();
  });

  it.each([['First page', 1], ['Previous page', 1], ['Next page', 3], ['Last page', 5], ['Page 4', 4]])(
    '%s goes to %i', async (name, page) => {
      const { onPageChange } = setup();
      await click(name);
      expect(onPageChange).toHaveBeenCalledWith(page);
    });

  it('does nothing for the current page', async () => {
    const { onPageChange } = setup();
    await click('Page 2');
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it.each([[1, ['First page', 'Previous page']], [5, ['Next page', 'Last page']]])(
    'disables the edge buttons on page %i', (currentPage, names) => {
      setup({ currentPage });
      names.forEach((name) => expect(screen.getByRole('button', { name })).toBeDisabled());
    });

  it.each([
    [1, ['1', '2', '3', '4', '5', '6', '7', '...', '20']],
    [10, ['1', '...', '7', '8', '9', '10', '11', '12', '13', '...', '20']],
    [20, ['1', '...', '14', '15', '16', '17', '18', '19', '20']],
  ])('windows the page list on page %i', (currentPage, expected) => {
    expect(pages(setup({ totalPages: 20, currentPage }).container)).toEqual(expected);
  });

  it('jumps to a typed page', async () => {
    const { onPageChange } = setup({ totalPages: 20, showJumper: true });
    await userEvent.type(screen.getByLabelText('Go to:'), '15{Enter}');
    expect(onPageChange).toHaveBeenCalledWith(15);
  });

  it.each(['0', '21'])('ignores a jump to %s', async (value) => {
    const { onPageChange } = setup({ totalPages: 20, showJumper: true });
    await userEvent.type(screen.getByLabelText('Go to:'), value);
    await click('Go');
    expect(onPageChange).not.toHaveBeenCalled();
  });
});

describe('SearchAndFilter', () => {
  const options = [{ value: 'paid', label: 'Paid' }];

  it('reports typing and clearing', async () => {
    const onSearchChange = vi.fn();
    render(<SearchAndFilter searchValue="ab" onSearchChange={onSearchChange} />);
    await userEvent.type(screen.getByLabelText('Search'), 'c');
    expect(onSearchChange).toHaveBeenLastCalledWith('abc');
    await click('Clear search');
    expect(onSearchChange).toHaveBeenLastCalledWith('');
  });

  it('reports filter selection and clearing', async () => {
    const onFilterChange = vi.fn();
    const { rerender } = render(<SearchAndFilter filterOptions={options} onFilterChange={onFilterChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Filter options'), 'paid');
    expect(onFilterChange).toHaveBeenLastCalledWith('paid');
    rerender(<SearchAndFilter filterOptions={options} filterValue="paid" onFilterChange={onFilterChange} />);
    await click('Clear filter');
    expect(onFilterChange).toHaveBeenLastCalledWith('');
  });

  it.each([[{ showFilter: false, filterOptions: options }], [{ filterOptions: [] }]])('hides the filter %#', (props) => {
    render(<SearchAndFilter {...props} />);
    expect(screen.queryByLabelText('Filter options')).not.toBeInTheDocument();
  });
});

describe('display components', () => {
  it('Table renders columns, custom cells and the empty row', () => {
    const columns = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B', render: (v) => `#${v}` }];
    const { rerender } = render(<Table columns={columns} data={[{ a: 'x', b: 2 }]} />);
    expect(screen.getAllByRole('cell').map((c) => c.textContent)).toEqual(['x', '#2']);
    rerender(<Table columns={columns} data={[]} />);
    expect(screen.getByText('No data available')).toHaveAttribute('colspan', '2');
  });

  it('EmptyState and GlobalLoader show their text or defaults', () => {
    render(<><EmptyState /><GlobalLoader /></>);
    expect(screen.getByText('No Data Found')).toBeInTheDocument();
    expect(screen.getByText('No data available.')).toBeInTheDocument();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('StatusBadge colours known and unknown statuses', () => {
    render(<><StatusBadge status="cancelled" /><StatusBadge status="mystery" /></>);
    expect(screen.getByText('cancelled')).toHaveStyle({ backgroundColor: '#f8d7da' });
    expect(screen.getByText('mystery')).toHaveStyle({ backgroundColor: '#f8f9fa' });
  });

  it('PageTitle shows buttons only when asked', async () => {
    const onButtonClick = vi.fn();
    const onBack = vi.fn();
    const { rerender } = render(<PageTitle title="T" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<PageTitle title="T" button buttonLabel="Add" onButtonClick={onButtonClick}
      backButton backButtonLabel="Back" onBackButtonClick={onBack} />);
    await click('Add');
    await click('Back');
    expect(onButtonClick).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
  });
});

describe('ProtectedRoute', () => {
  const open = () => render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route path="/private" element={<ProtectedRoute><p>Secret</p></ProtectedRoute>} />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );

  it('redirects visitors to login', async () => {
    open();
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Secret')).not.toBeInTheDocument();
  });

  it('shows the page to a logged in user', async () => {
    localStorage.setItem('user', JSON.stringify({ username: 'admin' }));
    open();
    expect(await screen.findByText('Secret')).toBeInTheDocument();
  });
});
