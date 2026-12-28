import { apiFetch } from '../../services/apiClient';
import React, { useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  ShieldCheck,
  Database,
} from 'lucide-react';
import { Modal } from '../../components/common';
import { parseCatalogFile } from '../../utils/catalogFileParser';

/**
 * Safe Catalog Import Modal with Dry-Run Preview before MySQL persistence.
 */
export default function CatalogImportModal({
  isOpen,
  onClose,
  importApiUrl,
  onImportComplete,
}) {
  const [sourceMode, setSourceMode] = useState('verified'); // 'verified' | 'file'
  const [duplicateStrategy, setDuplicateStrategy] = useState('skip'); // 'skip' | 'update'
  const [selectedFile, setSelectedFile] = useState(null);
  const [parsedFileProducts, setParsedFileProducts] = useState(null);

  const [dryRunResult, setDryRunResult] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleResetAndClose = () => {
    if (isProcessing) return;
    setDryRunResult(null);
    setErrorMessage(null);
    setSelectedFile(null);
    setParsedFileProducts(null);
    setSourceMode('verified');
    setDuplicateStrategy('skip');
    onClose();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0] || null;
    setErrorMessage(null);
    setDryRunResult(null);
    setSelectedFile(file);
    setParsedFileProducts(null);

    if (!file) return;

    try {
      const items = await parseCatalogFile(file);
      setParsedFileProducts(items);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to read catalog file.');
    }
  };

  const buildRequestBody = (dryRun) => {
    if (sourceMode === 'verified') {
      return {
        source: 'verified-catalog',
        dryRun,
        duplicateStrategy,
      };
    }
    return {
      products: parsedFileProducts,
      dryRun,
      duplicateStrategy,
    };
  };

  const handleRunDryPreview = async () => {
    setErrorMessage(null);

    if (sourceMode === 'file' && (!parsedFileProducts || parsedFileProducts.length === 0)) {
      setErrorMessage('Please upload a valid .json or .csv catalog file first.');
      return;
    }

    setIsProcessing(true);
    try {
      const response = await apiFetch(importApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildRequestBody(true)),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || `Dry-run preview failed (HTTP ${response.status})`);
      }

      setDryRunResult(result.data);
    } catch (err) {
      setErrorMessage(
        err.message === 'Failed to fetch'
          ? 'Could not reach the backend server to run the dry-run preview.'
          : err.message || 'Unable to preview catalog import.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!dryRunResult) return;
    setErrorMessage(null);
    setIsProcessing(true);

    try {
      const response = await apiFetch(importApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildRequestBody(false)),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || `Catalog import failed (HTTP ${response.status})`);
      }

      const summary = result.data;
      setDryRunResult(null);
      setSelectedFile(null);
      setParsedFileProducts(null);
      onImportComplete(summary);
    } catch (err) {
      setErrorMessage(
        err.message === 'Failed to fetch'
          ? 'Could not reach the backend server to complete the import.'
          : err.message || 'Catalog import failed.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const actionableCount =
    (dryRunResult?.readyToInsertCount ?? 0) + (dryRunResult?.readyToUpdateCount ?? 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleResetAndClose}
      size="lg"
      title={dryRunResult ? 'Catalog Import — Dry-Run Preview' : 'Import Retail Product Catalog'}
      subtitle={
        dryRunResult
          ? 'No database changes have been made yet. Review counts and placeholders before confirming.'
          : 'Run a safe dry-run check before importing verified products into MySQL.'
      }
      footer={
        dryRunResult ? (
          <>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => {
                setDryRunResult(null);
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={isProcessing || actionableCount === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isProcessing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              <span>
                {isProcessing
                  ? 'Importing...'
                  : `Confirm Import (${actionableCount} Products)`}
              </span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleResetAndClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isProcessing || (sourceMode === 'file' && !parsedFileProducts)}
              onClick={handleRunDryPreview}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isProcessing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              <span>{isProcessing ? 'Checking...' : 'Preview Import (Dry Run)'}</span>
            </button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {errorMessage && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
        )}

        {!dryRunResult ? (
          <>
            {/* Source Selection */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                1. Choose Catalog Source
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer hover:border-blue-300 transition-colors">
                <input
                  type="radio"
                  name="catalog-source"
                  checked={sourceMode === 'verified'}
                  onChange={() => {
                    setSourceMode('verified');
                    setErrorMessage(null);
                  }}
                  className="mt-0.5 text-blue-600"
                />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">
                    Verified Bangladesh FMCG Catalog (316 Products)
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Loads <code className="font-mono text-[11px]">research/product-catalog/product_catalog.json</code> directly from the repository.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer hover:border-blue-300 transition-colors">
                <input
                  type="radio"
                  name="catalog-source"
                  checked={sourceMode === 'file'}
                  onChange={() => {
                    setSourceMode('file');
                    setErrorMessage(null);
                  }}
                  className="mt-0.5 text-blue-600"
                />
                <div className="text-xs flex-1">
                  <p className="font-semibold text-slate-900">
                    Upload JSON or CSV Catalog File
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Upload <code className="font-mono text-[11px]">product_catalog.json</code>, <code className="font-mono text-[11px]">product_catalog.csv</code>, or a compatible file.
                  </p>
                </div>
              </label>
            </div>

            {sourceMode === 'file' && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center space-y-2">
                <FileSpreadsheet className="h-6 w-6 text-slate-400 mx-auto" />
                <div>
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{selectedFile ? 'Change File' : 'Select .json or .csv File'}</span>
                    <input
                      type="file"
                      accept=".json,.csv"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
                {selectedFile && (
                  <p className="text-xs text-slate-600">
                    Selected: <strong>{selectedFile.name}</strong>
                    {parsedFileProducts ? ` (${parsedFileProducts.length} rows parsed)` : ''}
                  </p>
                )}
              </div>
            )}

            {/* Duplicate Strategy */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                2. Duplicate Product Handling
              </label>
              <select
                value={duplicateStrategy}
                onChange={(e) => setDuplicateStrategy(e.target.value)}
                disabled={isProcessing}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="skip">
                  Skip duplicates by SKU, barcode, or normalized name (Recommended)
                </option>
                <option value="update">
                  Update matching active SKU metadata &amp; price (preserves existing stock)
                </option>
              </select>
            </div>
          </>
        ) : (
          <>
            {/* Dry-Run Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Total Analyzed</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">
                  {dryRunResult.totalReceived}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-[11px] font-medium text-emerald-700">Ready to Insert</p>
                <p className="text-lg font-bold text-emerald-800 mt-0.5">
                  {dryRunResult.readyToInsertCount}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-[11px] font-medium text-amber-700">Duplicates Skipped</p>
                <p className="text-lg font-bold text-amber-800 mt-0.5">
                  {dryRunResult.skippedCount}
                </p>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
                <p className="text-[11px] font-medium text-blue-700">New Categories</p>
                <p className="text-lg font-bold text-blue-800 mt-0.5">
                  {dryRunResult.categoriesToCreate?.length ?? 0}
                </p>
              </div>
            </div>

            {/* Unverified Cost & Barcode Disclosure */}
            {(dryRunResult.placeholderCostCount > 0 || dryRunResult.nullBarcodeCount > 0) && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <div className="space-y-1">
                  {dryRunResult.placeholderCostCount > 0 && (
                    <p>
                      <strong>{dryRunResult.placeholderCostCount}</strong> items have no verified cost price and will be stored as{' '}
                      <code className="font-mono font-semibold">0.00</code> (unverified DB placeholder required by schema).
                    </p>
                  )}
                  {dryRunResult.nullBarcodeCount > 0 && (
                    <p>
                      <strong>{dryRunResult.nullBarcodeCount}</strong> items have no verified barcode and will remain{' '}
                      <code className="font-mono font-semibold">NULL</code>.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Categories to Create */}
            {dryRunResult.categoriesToCreate?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  Categories to Create Automatically ({dryRunResult.categoriesToCreate.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {dryRunResult.categoriesToCreate.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Sample Preview Table */}
            {dryRunResult.sampleItems?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  Preview (First {dryRunResult.sampleItems.length} Validated Products)
                </p>
                <div className="max-h-52 overflow-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="py-2 px-2.5">SKU</th>
                        <th className="py-2 px-2.5">Product</th>
                        <th className="py-2 px-2.5">Category</th>
                        <th className="py-2 px-2.5 text-right">Sell (৳)</th>
                        <th className="py-2 px-2.5 text-right">Cost (৳)</th>
                        <th className="py-2 px-2.5">Barcode</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dryRunResult.sampleItems.map((item) => (
                        <tr key={item.sku}>
                          <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-600">
                            {item.sku}
                          </td>
                          <td className="py-1.5 px-2.5 font-medium text-slate-900">
                            {item.name}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-600">{item.category}</td>
                          <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-slate-900">
                            ৳{item.selling_price}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-mono text-slate-500">
                            {item.cost_price_is_placeholder ? '৳0 (Placeholder)' : `৳${item.cost_price}`}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-400">
                            {item.barcode || 'Unverified (null)'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Skipped / Error Details */}
            {dryRunResult.skippedItems?.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-700">
                  Skipped Duplicates ({dryRunResult.skippedCount})
                </p>
                <div className="max-h-28 overflow-auto rounded-xl border border-amber-200 bg-amber-50/40 p-2 text-[11px] text-amber-900 space-y-1">
                  {dryRunResult.skippedItems.map((s, idx) => (
                    <div key={`${s.sku}-${idx}`}>
                      Row {s.row}: <strong>{s.name}</strong> ({s.sku}) — {s.reason}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dryRunResult.errors?.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-rose-700">
                  Validation Errors ({dryRunResult.errorCount})
                </p>
                <div className="max-h-28 overflow-auto rounded-xl border border-rose-200 bg-rose-50/40 p-2 text-[11px] text-rose-900 space-y-1">
                  {dryRunResult.errors.map((e, idx) => (
                    <div key={`${e.row}-${idx}`}>
                      Row {e.row} ({e.sku || 'no-sku'}): {e.errors.join(', ')}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {actionableCount === 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <CheckCircle2 className="h-4 w-4 text-slate-500 shrink-0" />
                <span>All valid rows already exist in the database. Nothing new to import.</span>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
