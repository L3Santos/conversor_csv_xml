#!/usr/bin/env python3
"""
NF-e CSV to XML converter API
Recebe um CSV onde cada linha contém um XML completo de NF-e e retorna um ZIP com os XMLs.
"""
import csv
import io
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from typing import Optional

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

ID_PATTERN = re.compile(r'Id="(NFe\d+)"')

app = FastAPI(title="NF-e CSV to XML API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "X-Stats-Gerados",
        "X-Stats-Vazios",
        "X-Stats-Duplicados",
        "X-Stats-Erros",
        "X-Stats-Erros-Detalhes",
    ],
)


def extract_filename(xml_content: str, fallback_index: int) -> str:
    match = ID_PATTERN.search(xml_content)
    if match:
        return f"{match.group(1)}.xml"
    return f"nota_{fallback_index:04d}.xml"


@app.get("/python-api/healthz")
def health():
    return {"status": "ok"}


@app.post("/python-api/process")
async def process_csv(
    file: UploadFile = File(...),
    column: Optional[str] = Form(None),
    validate: bool = Form(True),
):
    try:
        raw = await file.read()
        # Try UTF-8 first, fall back to latin-1 (common in Brazilian systems)
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = raw.decode("latin-1")

        reader_file = io.StringIO(text)

        if column and column.strip():
            col = column.strip()
            reader = csv.DictReader(reader_file)
            fieldnames = reader.fieldnames or []
            if col not in fieldnames:
                return JSONResponse(
                    status_code=400,
                    content={
                        "error": f"Coluna '{col}' não encontrada.",
                        "colunas_disponiveis": list(fieldnames),
                    },
                )
            rows_iter = ((row[col], i) for i, row in enumerate(reader, start=1))
        else:
            reader_plain = csv.reader(reader_file)
            next(reader_plain, None)  # skip header
            rows_iter = ((row[0] if row else "", i) for i, row in enumerate(reader_plain, start=1))

        zip_buffer = io.BytesIO()
        nomes_usados: set[str] = set()
        stats = {"gerados": 0, "vazios": 0, "erros_validacao": 0, "duplicados": 0}
        error_details: list[str] = []

        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
            for xml_content, i in rows_iter:
                if not xml_content or not xml_content.strip():
                    stats["vazios"] += 1
                    continue

                filename = extract_filename(xml_content, i)

                if filename in nomes_usados:
                    stats["duplicados"] += 1
                    base, ext = os.path.splitext(filename)
                    filename = f"{base}_{i:04d}{ext}"
                nomes_usados.add(filename)

                xml_out = xml_content.strip()
                if not xml_out.startswith("<?xml"):
                    xml_out = '<?xml version="1.0" encoding="UTF-8"?>' + xml_out

                if validate:
                    try:
                        ET.fromstring(xml_out)
                    except ET.ParseError as e:
                        stats["erros_validacao"] += 1
                        error_details.append(f"Linha {i}: {e}")

                zf.writestr(filename, xml_out)
                stats["gerados"] += 1

        if stats["gerados"] == 0:
            return JSONResponse(
                status_code=400,
                content={
                    "error": "Nenhum XML foi gerado. Verifique o arquivo CSV e o nome da coluna.",
                    "stats": stats,
                },
            )

        zip_buffer.seek(0)
        headers = {
            "Content-Disposition": "attachment; filename=nfe_xmls.zip",
            "X-Stats-Gerados": str(stats["gerados"]),
            "X-Stats-Vazios": str(stats["vazios"]),
            "X-Stats-Duplicados": str(stats["duplicados"]),
            "X-Stats-Erros": str(stats["erros_validacao"]),
            "X-Stats-Erros-Detalhes": "; ".join(error_details[:5]),
        }

        return StreamingResponse(
            zip_buffer,
            media_type="application/zip",
            headers=headers,
        )

    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"error": f"Erro interno: {str(e)}"},
        )
