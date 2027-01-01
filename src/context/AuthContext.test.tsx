import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '../App';

const mockGetSession = vi.fn();
const mockSignIn = vi.fn();
const mockClaim = vi.fn();
const mockCreateOrg = vi.fn();
const mockJoinOrg = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue({ data: { ok: true }, error: null, status: 200 });
const mockFetchData = vi.fn().mockResolvedValue({ data: { looms: [], weavers: [], daily_counts: [], warps: [], owed_entries: [], wage_weeks: [], expenses: [], to_buy: [], loans: [], loan_payments: [], activity_log: [] }, error: null, status: 200 });

vi.mock('../lib/apiClient', () => ({
  isBackendConfigured: () => true,
  apiGetSession: () => mockGetSession(),
  apiSignIn: (input: unknown) => mockSignIn(input),
  apiClaimMigratedAccount: (input: unknown) => mockClaim(input),
  apiCreateOrg: (input: unknown) => mockCreateOrg(input),
  apiJoinOrg: (input: unknown) => mockJoinOrg(input),
  apiRotateInviteCode: vi.fn(),
  apiSignOut: () => mockSignOut(),
  apiFetchData: () => mockFetchData(),
  apiSyncRecord: vi.fn().mockResolvedValue({ data: { ok: true }, error: null, status: 200 }),
}));

const sampleMember = {
  user_id: 'u-1',
  unit_id: '11111111-1111-1111-1111-111111111101',
  org_name: 'Sri Lakshmi Venkateswara Power Looms',
  invite_code: 'SLV842',
  username: 'narendra',
  role: 'Owner' as const,
  email: 'narendrasaka948@gmail.com',
};

describe('Neon same-origin API Auth & Migrated Claim flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockGetSession.mockResolvedValue({ data: { member: null }, error: null, status: 200 });
  });

  it('switches to one-time password claim form when backend returns MIGRATED_CLAIM_REQUIRED', async () => {
    mockSignIn.mockResolvedValue({
      data: null,
      error: 'Account moved to fast server. Please set a new password once to continue.',
      code: 'MIGRATED_CLAIM_REQUIRED',
      status: 403,
    });
    mockClaim.mockResolvedValue({
      data: { member: sampleMember },
      error: null,
      status: 200,
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.change(await screen.findByLabelText(/Organization Code/i), {
      target: { value: 'SLV842' },
    });
    fireEvent.change(screen.getByLabelText(/Username or Gmail/i), {
      target: { value: 'narendra' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'temp123' },
    });
    const signInButtons = screen.getAllByRole('button', { name: /^Sign In$/i });
    fireEvent.click(signInButtons[signInButtons.length - 1]);

    expect(await screen.findByRole('heading', { name: /Set Your Password Once/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Gmail address/i), {
      target: { value: 'narendrasaka948@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/Create Password/i), {
      target: { value: 'securepass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Set Password & Sign In/i }));

    await waitFor(() => {
      expect(mockClaim).toHaveBeenCalledWith({
        orgCode: 'SLV842',
        username: 'narendra',
        email: 'narendrasaka948@gmail.com',
        newPassword: 'securepass',
      });
    });
    expect(await screen.findByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('creates a new organization in 1 step without waiting for email OTP', async () => {
    mockCreateOrg.mockResolvedValue({
      data: {
        member: {
          ...sampleMember,
          org_name: 'Padmavathi Silk Looms',
          invite_code: 'PSL999',
          username: 'ramesh',
        },
      },
      error: null,
      status: 201,
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Create Org/i }));

    fireEvent.change(screen.getByLabelText(/Organization Name/i), {
      target: { value: 'Padmavathi Silk Looms' },
    });
    fireEvent.change(screen.getByLabelText(/Create Username/i), {
      target: { value: 'ramesh' },
    });
    fireEvent.change(screen.getByLabelText(/Create Password/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Organization/i }));

    await waitFor(() => {
      expect(mockCreateOrg).toHaveBeenCalledWith({
        orgName: 'Padmavathi Silk Looms',
        username: 'ramesh',
        password: 'secret123',
        email: '',
      });
    });
    expect(await screen.findByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('joins an existing organization as Helper in 1 step', async () => {
    mockJoinOrg.mockResolvedValue({
      data: { member: { ...sampleMember, username: 'helper1', role: 'Helper' } },
      error: null,
      status: 201,
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Join Org/i }));

    fireEvent.change(screen.getByLabelText(/Organization Code/i), {
      target: { value: 'SLV842' },
    });
    fireEvent.change(screen.getByLabelText(/Create Username/i), {
      target: { value: 'helper1' },
    });
    fireEvent.change(screen.getByLabelText(/Create Password/i), {
      target: { value: 'helper123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Join Organization/i }));

    await waitFor(() => {
      expect(mockJoinOrg).toHaveBeenCalledWith({
        inviteCode: 'SLV842',
        username: 'helper1',
        password: 'helper123',
        role: 'Helper',
        email: '',
      });
    });
  });

  it('opens Home immediately when cached member exists in localStorage', async () => {
    localStorage.setItem('weave_member_cache_v2', JSON.stringify(sampleMember));
    mockGetSession.mockResolvedValue({ data: { member: sampleMember }, error: null, status: 200 });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    expect(await screen.findByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('does not bypass login on ?demo=1 when live backend is active', async () => {
    window.history.replaceState(null, '', '/?demo=1');
    mockGetSession.mockResolvedValue({ data: { member: null }, error: null, status: 200 });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    expect(await screen.findByRole('heading', { name: /Sign in to Weave/i })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Skip Login/i)).not.toBeInTheDocument();
    window.history.replaceState(null, '', '/');
  });
});
