{{- define "nabu.name" -}}
{{- if contains "nabu" .Release.Name }}{{ .Release.Name | trunc 50 | trimSuffix "-" }}{{ else }}{{ printf "%s-nabu" .Release.Name | trunc 50 | trimSuffix "-" }}{{ end -}}
{{- end }}
{{- define "nabu.selector" -}}
app.kubernetes.io/name: nabu
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
{{- define "nabu.labels" -}}
{{ include "nabu.selector" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}
