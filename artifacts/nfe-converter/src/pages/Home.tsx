import { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  X,
  Download,
  RotateCcw,
  AlertCircle,
  ArrowRight,
  CheckCircle,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Spinner } from '@/components/ui/spinner';

interface ConversionStats {
  gerados: number;
  vazios: number;
  duplicados: number;
  erros: number;
}

export default function Home() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<ConversionStats | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [columnName, setColumnName] = useState('');
  const [validateXml, setValidateXml] = useState(true);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && (dropped.name.endsWith('.csv') || dropped.type === 'text/csv')) {
      setFile(dropped);
      setErrorMsg(null);
    } else {
      toast({ variant: 'destructive', title: 'Apenas arquivos .csv são aceitos' });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0]);
      setErrorMsg(null);
    }
  };

  const handleReset = () => {
    setFile(null);
    setStats(null);
    setErrorMsg(null);
    setDownloadUrl(null);
    setColumnName('');
    setValidateXml(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConvert = async () => {
    if (!file) return;

    setIsConverting(true);
    setErrorMsg(null);
    setStats(null);
    setDownloadUrl(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      if (columnName.trim()) formData.append('column', columnName.trim());
      formData.append('validate', String(validateXml));

      const response = await fetch('/python-api/process', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        let msg = 'Erro desconhecido';
        try {
          const err = await response.json();
          msg = err.error || msg;
        } catch {
          msg = `HTTP ${response.status}`;
        }
        throw new Error(msg);
      }

      const gerados   = Number(response.headers.get('X-Stats-Gerados')    ?? 0);
      const vazios    = Number(response.headers.get('X-Stats-Vazios')     ?? 0);
      const duplicados = Number(response.headers.get('X-Stats-Duplicados') ?? 0);
      const erros     = Number(response.headers.get('X-Stats-Erros')      ?? 0);

      setStats({ gerados, vazios, duplicados, erros });

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);

      const a = document.createElement('a');
      a.href = url;
      a.download = 'nfe_xmls.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro durante a conversão.';
      setErrorMsg(msg);
    } finally {
      setIsConverting(false);
    }
  };

  const handleManualDownload = () => {
    if (!downloadUrl) return;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = 'nfe_xmls.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background text-foreground">

      {/* ── Top bar ──────────────────────────────────────── */}
      <header className="flex items-center gap-3 px-6 h-11 bg-card border-b border-border shrink-0 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-semibold tracking-tight text-foreground">NF-e</span>
          <span className="text-border text-sm leading-none">·</span>
          <span className="font-mono text-[11px] text-muted-foreground tracking-wide">CSV → XML</span>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {file && !stats && (
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <FileText className="w-3 h-3" />
              {file.name}
            </span>
          )}
          {stats && (
            <span className="flex items-center gap-1.5 text-[11px] text-primary font-medium">
              <CheckCircle className="w-3 h-3" />
              Concluído
            </span>
          )}
          <span className="font-mono text-[10px] text-muted-foreground/50 tabular-nums">v1.0.0</span>
        </div>
      </header>

      {/* ── Main grid ────────────────────────────────────── */}
      <div className="flex-1 grid grid-cols-[1fr_272px] overflow-hidden">

        {/* ── Left: drop zone or results ─────────────────── */}
        <div className="flex flex-col p-8 overflow-auto">

          {/* Section label */}
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-5">
            {stats ? 'Resultado da conversão' : 'Arquivo de entrada'}
          </p>

          {/* Error */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 px-4 py-3 mb-5 rounded border border-destructive/25 bg-destructive/5 text-sm">
              <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <span className="text-destructive/90 leading-snug">{errorMsg}</span>
            </div>
          )}

          {/* Stats */}
          {stats ? (
            <div className="flex-1 flex flex-col">
              <div className="bg-card rounded border border-border overflow-hidden mb-6 shadow-xs">
                {[
                  { label: 'XMLs gerados',         value: stats.gerados,    em: true  },
                  { label: 'Linhas vazias',         value: stats.vazios,     em: false },
                  { label: 'Duplicatas renomeadas', value: stats.duplicados, em: false },
                  { label: 'Erros de validação',   value: stats.erros,      em: false },
                ].map(({ label, value, em }, i, arr) => (
                  <div
                    key={label}
                    className={`flex items-center justify-between px-5 py-4
                      ${i < arr.length - 1 ? 'border-b border-border' : ''}
                      ${em ? 'bg-primary/4' : ''}`}
                  >
                    <span className={`text-sm ${em ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>
                      {label}
                    </span>
                    <span className={`font-mono font-semibold tabular-nums
                      ${em ? 'text-2xl text-primary' : 'text-base text-muted-foreground'}`}>
                      {value.toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleManualDownload}
                  data-testid="button-download-zip"
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm
                             font-medium rounded shadow-xs hover:opacity-90 active:opacity-80 transition-opacity"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar ZIP
                </button>
                <button
                  onClick={handleReset}
                  data-testid="button-reset"
                  className="flex items-center gap-2 px-4 py-2 border border-border bg-card
                             text-sm text-muted-foreground rounded hover:text-foreground
                             hover:border-foreground/20 transition-colors shadow-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Nova conversão
                </button>
              </div>
            </div>

          ) : (
            /* Drop zone */
            <div
              data-testid="upload-area"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !file && fileInputRef.current?.click()}
              className={`
                flex-1 flex flex-col items-center justify-center rounded
                border-2 border-dashed transition-all duration-150 select-none
                ${isDragging
                  ? 'border-primary bg-primary/5 scale-[1.005]'
                  : file
                    ? 'border-border bg-card cursor-default'
                    : 'border-border bg-card/60 hover:bg-card hover:border-border/70 cursor-pointer'
                }
              `}
            >
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileSelect}
                data-testid="input-file"
              />

              {file ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <FileText className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{file.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{formatBytes(file.size)}</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleReset(); }}
                    data-testid="button-remove-file"
                    className="flex items-center gap-1 text-xs text-muted-foreground
                               hover:text-destructive transition-colors"
                  >
                    <X className="w-3 h-3" />
                    Remover
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 pointer-events-none">
                  <div className="w-10 h-10 rounded-full bg-muted/70 flex items-center justify-center mb-1">
                    <Upload className="w-4 h-4 text-muted-foreground/70" />
                  </div>
                  <p className="text-sm text-foreground/70 font-medium">Arraste o arquivo CSV aqui</p>
                  <p className="text-xs text-muted-foreground">ou clique para selecionar</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Right: config sidebar ──────────────────────── */}
        <div className="flex flex-col border-l border-border bg-muted/40 overflow-auto">

          {/* Label */}
          <div className="px-5 pt-7 pb-4 border-b border-border">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Configuração
            </p>
          </div>

          <div className="flex flex-col flex-1 px-5 py-5 gap-5">

            {/* Column name */}
            <div className="space-y-1.5">
              <label htmlFor="column-name" className="text-xs font-medium text-foreground/80">
                Coluna XML
              </label>
              <input
                id="column-name"
                type="text"
                value={columnName}
                onChange={(e) => setColumnName(e.target.value)}
                placeholder="primeira coluna"
                data-testid="input-column-name"
                className="w-full bg-card border border-border text-sm px-3 py-2 rounded
                           font-mono placeholder:text-muted-foreground/50 text-foreground
                           focus:outline-none focus:ring-2 focus:ring-primary/30
                           focus:border-primary/50 transition-shadow shadow-2xs"
              />
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Deixe em branco para usar a primeira coluna do CSV
              </p>
            </div>

            {/* Validate XML */}
            <label
              className="flex items-start gap-2.5 cursor-pointer group"
              htmlFor="validate-xml"
            >
              <Checkbox
                id="validate-xml"
                checked={validateXml}
                onCheckedChange={(v) => setValidateXml(!!v)}
                data-testid="checkbox-validate"
                className="mt-0.5 shrink-0"
              />
              <div>
                <p className="text-sm font-medium text-foreground/90 group-hover:text-foreground transition-colors">
                  Validar XML
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                  Verifica a estrutura de cada NF-e antes de empacotar
                </p>
              </div>
            </label>

          </div>

          {/* Convert — pinned at bottom */}
          <div className="px-5 pb-6 pt-3 border-t border-border">
            <button
              onClick={handleConvert}
              disabled={!file || isConverting}
              data-testid="button-submit"
              className="flex items-center justify-center gap-2 w-full py-2.5 px-4
                         text-sm font-medium rounded shadow-xs
                         bg-primary text-white
                         hover:opacity-90 active:opacity-80 transition-opacity
                         disabled:opacity-35 disabled:cursor-not-allowed"
            >
              {isConverting ? (
                <>
                  <Spinner className="w-3.5 h-3.5" />
                  Processando...
                </>
              ) : (
                <>
                  Converter
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
