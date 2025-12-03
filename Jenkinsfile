pipeline {
    agent any

    environment {
        NODE_VERSION = '20'
        NPM_CONFIG_CACHE = "${WORKSPACE}/.npm"
    }

    options {
        timeout(time: 30, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    stages {
        stage('Checkout') {
            steps {
                script {
                    echo 'Checking out source code...'
                    checkout scm
                }
            }
        }

        stage('Setup Node.js') {
            steps {
                script {
                    echo "Setting up Node.js ${NODE_VERSION}..."
                    sh """
                        node --version || echo "Node.js not found, installing..."
                        npm --version || echo "npm not found, installing..."
                    """
                }
            }
        }

        stage('Install Dependencies') {
            steps {
                script {
                    echo 'Installing dependencies...'
                    sh 'npm ci --legacy-peer-deps'
                }
            }
        }

        stage('Lint') {
            steps {
                script {
                    echo 'Running linter...'
                    sh 'npm run lint'
                }
            }
            post {
                failure {
                    echo 'Linting failed!'
                }
            }
        }

        stage('Type Check') {
            steps {
                script {
                    echo 'Running TypeScript type check...'
                    sh 'npx tsc --noEmit'
                }
            }
            post {
                failure {
                    echo 'Type checking failed!'
                }
            }
        }

        stage('Unit Tests') {
            steps {
                script {
                    echo 'Running unit tests...'
                    sh 'npm test -- --coverage --watchAll=false'
                }
            }
            post {
                always {
                    echo 'Publishing test results...'
                    junit 'coverage/junit.xml' // Optional: if you configure Jest to output JUnit format
                    publishHTML([
                        reportDir: 'coverage',
                        reportFiles: 'index.html',
                        reportName: 'Coverage Report',
                        keepAll: true
                    ])
                }
                failure {
                    echo 'Unit tests failed!'
                }
            }
        }

        stage('Build') {
            steps {
                script {
                    echo 'Building Next.js application...'
                    sh 'npm run build'
                }
            }
            post {
                failure {
                    echo 'Build failed!'
                }
            }
        }
    }

    post {
        always {
            echo 'Cleaning up...'
            cleanWs()
        }
        success {
            echo 'Pipeline succeeded! ✅'
        }
        failure {
            echo 'Pipeline failed! ❌'
        }
        unstable {
            echo 'Pipeline is unstable! ⚠️'
        }
    }
}

