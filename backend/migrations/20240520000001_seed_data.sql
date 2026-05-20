-- Seed Data for Coding Trainer

INSERT INTO achievements (id, name, description, icon) VALUES 
('first_run', 'Primeros Pasos', 'Has ejecutado tu primer código en el entrenador.', 'Zap'),
('problem_solver', 'Solucionador', 'Has resuelto tu primer problema de algoritmos.', 'Trophy');

INSERT INTO problems (id, title, description, difficulty, language, initial_code, test_cases) VALUES 
('sum_two', 'Suma de Dos', 'Escribe una función `sum(a, b)` que devuelva la suma de `a` y `b`.', 'Easy', 'javascript', 
'function sum(a, b) {\n  // Tu código aquí\n}', 
'[{"input": [2, 3], "expected": 5}, {"input": [10, -5], "expected": 5}, {"input": [0, 0], "expected": 0}]'),

('palindrome', 'Palíndromo', 'Escribe una función `isPalindrome(str)` que devuelva `true` si la cadena es un palíndromo y `false` en caso contrario.', 'Normal', 'javascript', 
'function isPalindrome(str) {\n  // Tu código aquí\n}', 
'[{"input": ["radar"], "expected": true}, {"input": ["hola"], "expected": false}, {"input": ["level"], "expected": true}]');
