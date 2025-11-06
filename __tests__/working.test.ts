// Mock the multi-tenant-db module
jest.mock('../app/lib/multi-tenant-db', () => ({
  multiTenantDb: {
    forTenant: jest.fn(() => ({
      run: jest.fn()
    }))
  }
}));

// Mock next/cache
jest.mock('next/cache', () => ({
  revalidatePath: jest.fn()
}));

import { addItem } from '../app/actions';
import { multiTenantDb } from '../app/lib/multi-tenant-db';
import { revalidatePath } from 'next/cache';

describe('Actions Test', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should call multiTenantDb.forTenant when adding an item', async () => {
    const mockRun = jest.fn();
    (multiTenantDb.forTenant as jest.Mock).mockReturnValue({ run: mockRun });

    await addItem('tenant1', { name: 'Test Item', quantity: 1 });

    expect(multiTenantDb.forTenant).toHaveBeenCalledWith('tenant1');
    expect(mockRun).toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });
});