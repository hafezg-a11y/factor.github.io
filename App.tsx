import React, { useState, useEffect, useCallback } from 'react';
import { UploadIcon, DownloadIcon, SpinnerIcon, FileIcon, CheckCircleIcon, XCircleIcon } from './components/icons';

// pdf-lib is loaded from a CDN script in index.html, which exposes a global 'PDFLib' object.
// We assert its type here to satisfy TypeScript.
declare const PDFLib: any;

const App: React.FC = () => {
    const [selectedFiles, setSelectedFiles] = useState<File[] | null>(null);
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        // Clean up the object URL to avoid memory leaks when the component unmounts or the URL changes.
        return () => {
            if (downloadUrl) {
                URL.revokeObjectURL(downloadUrl);
            }
        };
    }, [downloadUrl]);

    const processPdfs = useCallback(async (files: File[]) => {
        if (!files || files.length === 0) return;

        setIsProcessing(true);
        setError(null);
        if (downloadUrl) {
            URL.revokeObjectURL(downloadUrl);
        }
        setDownloadUrl(null);

        try {
            const { PDFDocument } = PDFLib;
            const mergedPdfDoc = await PDFDocument.create();
            
            // 2 cm ≈ 56.7 PostScript points. We use a negative value to shift down.
            const shiftAmount = -56.7; 

            for (const file of files) {
                const existingPdfBytes = await file.arrayBuffer();
                const pdfDoc = await PDFDocument.load(existingPdfBytes);
                
                const pages = pdfDoc.getPages();
                pages.forEach(page => {
                    page.translateContent(0, shiftAmount);
                });

                const copiedPages = await mergedPdfDoc.copyPages(pdfDoc, pdfDoc.getPageIndices());
                copiedPages.forEach(page => mergedPdfDoc.addPage(page));
            }

            if (mergedPdfDoc.getPageCount() > 0) {
                const pdfBytes = await mergedPdfDoc.save();
                const blob = new Blob([pdfBytes], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                setDownloadUrl(url);
            } else {
                 setError("No pages were found in the selected files to merge.");
                 setSelectedFiles(null);
            }

        } catch (err) {
            console.error('Error processing PDFs:', err);
            // FIX: The error variable `err` is of type `unknown`. We must check its type before accessing properties.
            if (err instanceof Error) {
                setError(`Failed to process PDFs: ${err.message}. A file might be corrupted or protected.`);
            } else {
                setError('Failed to process PDFs. A file might be corrupted or protected.');
            }
            setSelectedFiles(null);
        } finally {
            setIsProcessing(false);
        }
    }, [downloadUrl]);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files ? Array.from(event.target.files) : [];
        const pdfFiles = files.filter(file => file.type === 'application/pdf');

        if (pdfFiles.length > 0) {
            setSelectedFiles(pdfFiles);
            processPdfs(pdfFiles);
        } else {
            setError('Please select at least one valid PDF file.');
            setSelectedFiles(null);
        }
        // Reset file input to allow uploading the same file(s) again
        event.target.value = ''; 
    };
    
    const getStatus = () => {
        if (isProcessing) {
            return {
                icon: <SpinnerIcon />,
                message: `Processing ${selectedFiles?.length} file(s)...`,
                color: 'text-gray-600'
            };
        }
        if (error) {
            return {
                icon: <XCircleIcon />,
                message: error,
                color: 'text-red-600'
            };
        }
        if (downloadUrl && selectedFiles) {
            return {
                icon: <CheckCircleIcon />,
                message: `${selectedFiles.length} file(s) were processed and merged successfully.`,
                color: 'text-green-600'
            };
        }
        return {
            icon: <FileIcon />,
            message: 'Upload one or more PDFs to begin.',
            color: 'text-gray-500'
        };
    };

    const status = getStatus();

    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50 font-sans">
            <div className="w-full max-w-lg bg-white rounded-xl shadow-lg border border-gray-200 p-8 space-y-8">
                <div className="text-center">
                    <h1 className="text-3xl font-bold text-gray-800">PDF Content Shifter & Merger</h1>
                    <p className="text-gray-600 mt-2">Upload multiple PDFs, shift their content down by 2cm, and merge them into a single file.</p>
                </div>

                <div className="flex flex-col items-center justify-center space-y-6">
                    <label 
                        htmlFor="pdf-upload" 
                        className={`
                            relative flex items-center justify-center gap-3 px-6 py-3 text-white font-semibold rounded-lg shadow-md
                            cursor-pointer transition-all duration-300 ease-in-out
                            ${isProcessing ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}
                        `}
                    >
                        <UploadIcon />
                        <span>{selectedFiles ? 'Upload More PDFs' : 'Upload PDFs'}</span>
                        <input
                            id="pdf-upload"
                            type="file"
                            accept="application/pdf"
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            onChange={handleFileChange}
                            disabled={isProcessing}
                            multiple
                        />
                    </label>

                    {downloadUrl && !isProcessing && (
                        <a
                            href={downloadUrl}
                            download="merged-and-shifted.pdf"
                            className="flex items-center justify-center gap-3 px-6 py-3 text-white font-semibold bg-green-600 rounded-lg shadow-md hover:bg-green-700 transition-all duration-300 ease-in-out"
                        >
                            <DownloadIcon />
                            <span>Download Merged PDF</span>
                        </a>
                    )}
                </div>

                <div className="bg-gray-100 p-4 rounded-lg text-center">
                    <div className="flex items-center justify-center gap-3">
                        {status.icon}
                        <p className={`font-medium ${status.color}`}>{status.message}</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default App;
