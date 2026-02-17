import React from 'react';
import { useCollab } from './CollaborativeProvider';

interface CollabInputProps {
  name: string;
  label: string;
  children: React.ReactElement;
}

export function CollabInput({ name, label, children }: CollabInputProps) {
  const context = useCollab();

  // If not in collab mode, return children as-is
  if (!context) {
    return children;
  }

  const { formData, updateField, setFocus, awarenessStates, role, userToken } = context;

  // Find who's editing this field (exclude current user)
  const editors = Array.from(awarenessStates.values()).filter(
    (s) => s.focusedField === name && s.userToken !== userToken
  );

  // Debug logging
  if (name === 'name') {
    console.log(`[CollabInput:${name}] Current awareness:`, {
      myToken: userToken,
      allStates: Array.from(awarenessStates.entries()),
      editorsForThisField: editors,
    });
  }

  const bgColor = editors.length > 0 ? editors[0].color + '33' : 'transparent'; // Add transparency
  const borderColor = editors.length > 0 ? editors[0].color : '#ccc';
  const isReadOnly = role === 'supervisor';

  return (
    <div style={{ marginBottom: '15px', position: 'relative' }}>
      <label
        htmlFor={name}
        style={{
          display: 'block',
          fontSize: '14px',
          fontWeight: 'bold',
          marginBottom: '5px',
          color: '#333',
        }}
      >
        {label}
        {editors.length > 0 && (
          <span
            style={{
              marginLeft: '8px',
              fontSize: '11px',
              color: editors[0].color,
              fontWeight: 'normal',
              fontStyle: 'italic',
            }}
          >
            ({editors[0].userName} is editing)
          </span>
        )}
      </label>

      {React.cloneElement(children, {
        id: name,
        name: name,
        value: formData[name] ?? '',
        onChange: isReadOnly
          ? undefined
          : (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
              updateField(name, e.target.value);
            },
        onFocus: isReadOnly
          ? undefined
          : () => {
              setFocus(name);
            },
        onBlur: isReadOnly
          ? undefined
          : () => {
              setFocus(null);
            },
        readOnly: isReadOnly,
        disabled: isReadOnly,
        style: {
          ...children.props.style,
          width: '100%',
          padding: '8px 12px',
          fontSize: '14px',
          border: `2px solid ${borderColor}`,
          borderRadius: '4px',
          backgroundColor: bgColor,
          transition: 'background-color 0.3s ease, border-color 0.3s ease',
          opacity: isReadOnly ? 0.6 : 1,
          cursor: isReadOnly ? 'not-allowed' : 'text',
        },
      })}
    </div>
  );
}
