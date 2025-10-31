'use client';

import { addItem, getItems, updateItem, deleteItem } from './actions';
import { useState, useEffect } from 'react';
import type { Item } from '@prisma/client';

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTenant, setSelectedTenant] = useState('tenant_01');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<{ name: string; quantity: number }>({
    name: '',
    quantity: 0,
  });

  useEffect(() => {
    async function fetchItems() {
      const fetchedItems = await getItems(selectedTenant);
      setItems(fetchedItems);
      setIsLoading(false);
    }
    fetchItems();
  }, [selectedTenant]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const item: Omit<Item, 'tenantId' | 'id'> = {
      name: formData.get('name') as string,
      quantity: parseInt(formData.get('quantity') as string),
    };

    await addItem(selectedTenant, item);

    // Refresh the items list
    const updatedItems = await getItems(selectedTenant);
    setItems(updatedItems);

    // Reset form with null check
    if (e.currentTarget) {
      e.currentTarget.reset();
    }
  };

  const handleEdit = (item: Item) => {
    setEditingId(item.id);
    setEditData({ name: item.name, quantity: item.quantity });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditData({ name: '', quantity: 0 });
  };

  const handleSaveEdit = async (itemId: string) => {
    await updateItem(selectedTenant, itemId, editData);
    setEditingId(null);
    const updatedItems = await getItems(selectedTenant);
    setItems(updatedItems);
  };

  const handleDelete = async (itemId: string) => {
    if (confirm('Are you sure you want to delete this item?')) {
      await deleteItem(selectedTenant, itemId);
      const updatedItems = await getItems(selectedTenant);
      setItems(updatedItems);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-50 py-8 dark:bg-black flex items-center justify-center">
        <div className="text-black dark:text-zinc-50">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 py-8 dark:bg-black">
      <div className="max-w-4xl mx-auto px-4">
        <h1 className="text-3xl font-semibold text-black dark:text-zinc-50 mb-8">Item Manager</h1>

        {/* Tenant Selection */}
        <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 mb-8">
          <h2 className="text-xl font-medium text-black dark:text-zinc-50 mb-4">Select Tenant</h2>
          <select
            value={selectedTenant}
            onChange={(e) => setSelectedTenant(e.target.value)}
            className="w-full md:w-auto px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md bg-white dark:bg-zinc-800 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-500"
          >
            <option value="tenant_01">Tenant 01</option>
            <option value="tenant_02">Tenant 02</option>
            <option value="tenant_03">Tenant 03</option>
          </select>
        </div>

        {/* Form Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 mb-8">
          <h2 className="text-xl font-medium text-black dark:text-zinc-50 mb-4">Add New Item</h2>
          <form onSubmit={handleSubmit} className="flex gap-4">
            <div className="flex-1">
              <label
                htmlFor="name"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Name
              </label>
              <input
                type="text"
                id="name"
                name="name"
                required
                className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md bg-white dark:bg-zinc-800 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-500"
                placeholder="Enter item name"
              />
            </div>
            <div className="flex-1">
              <label
                htmlFor="quantity"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Quantity
              </label>
              <input
                type="number"
                id="quantity"
                name="quantity"
                required
                min="0"
                className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-md bg-white dark:bg-zinc-800 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-500"
                placeholder="Enter quantity"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="px-6 py-2 bg-black dark:bg-zinc-50 text-white dark:text-black rounded-md hover:bg-zinc-800 dark:hover:bg-zinc-200 focus:outline-none focus:ring-2 focus:ring-zinc-500"
              >
                Add Item
              </button>
            </div>
          </form>
        </div>

        {/* Table Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800">
          <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
            <h2 className="text-xl font-medium text-black dark:text-zinc-50">Items List</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
              <thead className="bg-zinc-50 dark:bg-zinc-800">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-zinc-900 divide-y divide-zinc-200 dark:divide-zinc-800">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-4 text-center text-zinc-500 dark:text-zinc-400">
                      No items found. Add your first item above.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-black dark:text-zinc-50">
                        {item.id}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-black dark:text-zinc-50">
                        {editingId === item.id ? (
                          <input
                            type="text"
                            value={editData.name}
                            onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                            className="w-full px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-black dark:text-zinc-50"
                          />
                        ) : (
                          item.name
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-black dark:text-zinc-50">
                        {editingId === item.id ? (
                          <input
                            type="number"
                            value={editData.quantity}
                            onChange={(e) =>
                              setEditData({ ...editData, quantity: parseInt(e.target.value) })
                            }
                            className="w-full px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-black dark:text-zinc-50"
                            min="0"
                          />
                        ) : (
                          item.quantity
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-black dark:text-zinc-50">
                        {editingId === item.id ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleSaveEdit(item.id)}
                              className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 text-xs"
                            >
                              Save
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleEdit(item)}
                              className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 text-xs"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 text-xs"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
