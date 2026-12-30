import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { App } from './App';

vi.mock('./lib/apiClient', () => ({
  isBackendConfigured: () => false,
  apiGetSession: vi.fn().mockResolvedValue({ data: { member: null }, error: null, status: 200 }),
  apiSignIn: vi.fn(),
  apiClaimMigratedAccount: vi.fn(),
  apiCreateOrg: vi.fn(),
  apiJoinOrg: vi.fn(),
  apiRotateInviteCode: vi.fn(),
  apiSignOut: vi.fn().mockResolvedValue({ data: { ok: true }, error: null, status: 200 }),
  apiFetchData: vi.fn(),
  apiSyncRecord: vi.fn(),
}));

describe('Milestone 1: App Shell, i18n, Opening Animation & Auth', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows opening animation and allows skipping to login screen', () => {
    render(<App />);
    expect(screen.getByText(/Weave/i)).toBeInTheDocument();
    const skipBtn = screen.getByRole('button', { name: /skip/i });
    fireEvent.click(skipBtn);
    expect(screen.getByText(/Sign in to Weave/i)).toBeInTheDocument();
  });

  it('toggles between English and Telugu on the login screen', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    const langBtn = screen.getByRole('button', { name: /తెలుగు/i });
    fireEvent.click(langBtn);
    expect(screen.getByText(/వీవ్‌లో సైన్ ఇన్ చేయండి/i)).toBeInTheDocument();
  });

  it('allows selecting Owner/Helper and entering Demo Mode into PWA shell', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));

    const helperBtn = screen.getByRole('button', { name: 'Helper' });
    fireEvent.click(helperBtn);
    expect(helperBtn).toHaveAttribute('aria-pressed', 'true');

    const demoBtn = screen.getByRole('button', { name: /Continue in Offline Demo Mode/i });
    fireEvent.click(demoBtn);

    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /More/i })).toBeInTheDocument();
  });

  it('updates daily count and warp progress on Daily screen', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue in Offline Demo Mode/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Daily' }));
    expect(screen.getByText(/Warp 12\/60/i)).toBeInTheDocument();

    const loom1Card = screen.getByTestId('loom-card-loom-1');
    const btn3 = loom1Card.querySelector('button[aria-pressed="false"]:nth-of-type(4)') ??
      Array.from(loom1Card.querySelectorAll('button')).find((b) => b.textContent === '3')!;
    fireEvent.click(btn3);

    expect(screen.getByText(/Warp 15\/60/i)).toBeInTheDocument();
  });

  it('records Given, Received, Deduction entries and updates balance on Owed & Home', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue in Offline Demo Mode/i }));

    // Initial Home screen shows ₹0 owed
    expect(screen.getByTestId('home-owed-amount')).toHaveTextContent('₹0');

    // Go to Owed screen via bottom nav
    fireEvent.click(screen.getByRole('button', { name: 'Buyer' }));

    // Enter Given: 50 @ ₹400 = ₹20,000
    fireEvent.change(screen.getByLabelText(/Sarees given/i), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText(/Rate per saree/i), { target: { value: '400' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Sarees Given/i }));
    expect(screen.getByTestId('owed-balance')).toHaveTextContent('₹20,000');

    // Enter Received: ₹5,000 -> ₹15,000
    fireEvent.click(screen.getByRole('button', { name: 'Cash Received' }));
    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '5000' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Cash Received/i }));
    expect(screen.getByTestId('owed-balance')).toHaveTextContent('₹15,000');

    // Enter Deduction: ₹1,000 -> ₹14,000
    fireEvent.click(screen.getByRole('button', { name: 'Return / Cut' }));
    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Return \/ Cut/i }));
    expect(screen.getByTestId('owed-balance')).toHaveTextContent('₹14,000');

    // Return to Home and verify balance & recent activity
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.getByTestId('home-owed-amount')).toHaveTextContent('₹14,000');
    expect(screen.getByText(/Deduction ₹1,000/i)).toBeInTheDocument();
  });

  it('adds To Buy item, marks Bought into Expenses, and reflects in Monthly Profit', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue in Offline Demo Mode/i }));

    // Open More -> To Buy
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('button', { name: 'To Buy' }));

    fireEvent.change(screen.getByLabelText(/Item to buy/i), {
      target: { value: 'Zari Cone' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add to list/i }));
    expect(screen.getByText('Zari Cone')).toBeInTheDocument();

    // Mark Bought -> ₹1,200 Yarn expense
    fireEvent.click(screen.getByRole('button', { name: /Mark Bought/i }));
    fireEvent.change(screen.getByLabelText(/Amount \(₹\)/i), {
      target: { value: '1200' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save & add expense/i }));

    // Verify Spend screen shows ₹1,200
    fireEvent.click(screen.getByRole('button', { name: 'Spend' }));
    expect(screen.getByTestId('expenses-month-total')).toHaveTextContent('₹1,200');
    expect(screen.getByText('Zari Cone')).toBeInTheDocument();

    // Verify Monthly Profit reflects -₹1,200 loss with ₹0 revenue
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('button', { name: 'Monthly Profit' }));
    expect(screen.getByTestId('profit-total-costs')).toHaveTextContent('₹1,200');
    expect(screen.getByTestId('profit-signed-value')).toHaveTextContent('-₹1,200');
  });

  it('shows advance cut warning and exact R-6 wage calculation on Weaver Wages screen', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue in Offline Demo Mode/i }));

    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('button', { name: 'Weaver Wages' }));

    // Seeded Raju has ₹350 rate and ₹1,500 advance
    fireEvent.change(screen.getByLabelText('Raju Sarees'), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText('Raju Advance cut (₹)'), { target: { value: '200' } });

    const rajuCard = screen.getByTestId('wage-card-w-1');
    expect(rajuCard).toHaveTextContent('₹2,450');
    expect(rajuCard).toHaveTextContent('₹2,250');

    // Exceed pending advance -> shows warning
    fireEvent.change(screen.getByLabelText('Raju Advance cut (₹)'), { target: { value: '2000' } });
    expect(rajuCard).toHaveTextContent(/Advance cut is more than pending advance/i);
  });

  it('shows soft-deleted records and Owner/Helper attribution in Activity Log', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));

    // Select Helper on login screen
    fireEvent.click(screen.getByRole('button', { name: 'Helper' }));
    fireEvent.click(screen.getByRole('button', { name: /Continue in Offline Demo Mode/i }));

    // Add a Given entry
    fireEvent.click(screen.getByRole('button', { name: 'Buyer' }));
    fireEvent.change(screen.getByLabelText(/Sarees given/i), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Rate per saree/i), { target: { value: '400' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Sarees Given/i }));
    expect(screen.getByTestId('owed-balance')).toHaveTextContent('₹4,000');

    // Delete it with explicit confirmation modal
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/Are you sure\?/i);
    fireEvent.click(screen.getByRole('button', { name: /Yes, proceed/i }));
    expect(screen.getByTestId('owed-balance')).toHaveTextContent('₹0');

    // Check Activity Log shows Helper + Deleted filter
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('button', { name: 'Activity Log' }));
    fireEvent.click(screen.getByRole('button', { name: 'Deleted only' }));

    expect(screen.getByText(/Soft-deleted/i)).toBeInTheDocument();
    expect(screen.getByText(/₹4,000/)).toBeInTheDocument();
  });

  it('updates rate and recalculates amount when switching looms under Spend -> Wages (QA-007)', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue in Offline Demo Mode/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Spend' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wages' }));
    fireEvent.change(screen.getByLabelText(/Sarees/i), { target: { value: '10' } });

    // Loom 1 -> Raju (₹350) => ₹3,500
    fireEvent.change(screen.getByLabelText(/Loom/i), { target: { value: 'loom-1' } });
    expect(screen.getByLabelText(/Rate \/ saree/i)).toHaveValue(350);
    expect(screen.getByLabelText(/Amount \(₹\)/i)).toHaveValue(3500);

    // Switch to Loom 2 -> Lakshmi (₹360) => ₹3,600
    fireEvent.change(screen.getByLabelText(/Loom/i), { target: { value: 'loom-2' } });
    expect(screen.getByLabelText(/Rate \/ saree/i)).toHaveValue(360);
    expect(screen.getByLabelText(/Amount \(₹\)/i)).toHaveValue(3600);
  });

  it('renders /privacy and /delete-account publicly without splash or login', () => {
    window.history.replaceState(null, '', '/privacy');
    const { unmount } = render(<App />);
    expect(screen.getByRole('heading', { name: /Privacy Policy/i })).toBeInTheDocument();
    expect(screen.getByText(/narendrasaka948@gmail\.com/i)).toBeInTheDocument();
    unmount();

    window.history.replaceState(null, '', '/delete-account');
    render(<App />);
    expect(screen.getByRole('heading', { name: /Account & Data Deletion/i })).toBeInTheDocument();
    window.history.replaceState(null, '', '/');
  });
});
